import { categoryParentIssue } from '@/modules/content/domain/category-tree'
import { AppError } from '@/shared/errors/app-error'
import { hasPermission, requirePermission, requireWebsiteAccess, type ActorContext } from '@/shared/auth/guards'
import type { AuditLogger } from '@/modules/audit/domain/types'
import type { PaginatedResult } from '@/shared/validation/pagination'
import type { ContentRepository, ArticleWriteRow } from '@/modules/content/infrastructure/content.repository'
import type { ContentArticle, ContentLifecycleStatus } from '@/modules/content/domain/types'
import { planServiceTopicChange } from '@/modules/content/domain/service-topics'
import { CONTENT_PIPELINE } from '@/lib/pipelines/definitions'
import { SELF_APPROVAL_MESSAGE, blockReason, checkReason, findAction, selfApprovalBlocked } from '@/lib/pipelines/evaluate'
import type { ServiceTopicRepository } from '@/modules/content/infrastructure/service-topic.repository'
import {
  RESERVED_ARTICLE_SLUGS,
  buildSearchText,
  canTransition,
  estimateReadingMinutes,
  permissionForTransition,
  slugify,
} from '@/modules/content/domain/article-content'
import type {
  ArticleCreateInput,
  ArticleListQuery,
  ArticlePublishInput,
  ArticleUpdateInput,
  AuthorCreateInput,
  AuthorUpdateInput,
  CategoryCreateInput,
  CategoryUpdateInput,
  TagCreateInput,
} from '@/modules/content/schemas/content.schema'

/** Resolves a website's owning organization (shared/organization/resolve-website-organization in production). */
export type WebsiteOrganizationResolver = (websiteId: string) => Promise<string>

/**
 * Content Hub admin service. Every mutation checks the permission key AND
 * website access, and writes an audit log entry. The database enforces the
 * same workflow rules again (policies/0008 guard trigger), so a direct
 * PostgREST call cannot skip review either.
 */
export class ContentService {
  constructor(
    private readonly repository: ContentRepository,
    private readonly resolveOrganizationId: WebsiteOrganizationResolver,
    private readonly auditLogger: AuditLogger,
    /** Migration 0047 tables; optional so older wiring/tests keep working. */
    private readonly serviceTopics?: ServiceTopicRepository,
  ) {}

  private async checkWebsiteAccess(actor: ActorContext, websiteId: string) {
    const organizationId = await this.resolveOrganizationId(websiteId)
    requireWebsiteAccess(actor, { id: websiteId, organizationId })
  }

  private async audit(actor: ActorContext, websiteId: string | null, action: string, entityType: string, entityId: string, requestId: string, reason?: string) {
    await this.auditLogger({ actorUserId: actor.userId, organizationId: actor.organizationId, websiteId, action, entityType, entityId, requestId, ...(reason ? { reason } : {}) })
  }

  private async loadArticle(id: string): Promise<ContentArticle> {
    const article = await this.repository.findArticleById(id)
    if (!article) throw AppError.notFound('ContentArticle', id)
    return article
  }

  // Articles ------------------------------------------------------------------

  async listArticles(actor: ActorContext, query: ArticleListQuery): Promise<PaginatedResult<ContentArticle>> {
    requirePermission(actor, 'content.article.read')
    await this.checkWebsiteAccess(actor, query.websiteId)
    return this.repository.listArticles({
      websiteId: query.websiteId,
      locale: query.locale,
      status: query.status,
      categoryId: query.categoryId,
      search: query.search,
      page: query.page,
      pageSize: query.pageSize,
    })
  }

  async getArticle(actor: ActorContext, id: string) {
    requirePermission(actor, 'content.article.read')
    const article = await this.loadArticle(id)
    await this.checkWebsiteAccess(actor, article.websiteId)
    return article
  }

  /** Slug must be well-formed, not reserved, not a category slug, and free. */
  private async assertSlugAvailable(websiteId: string, locale: string, slug: string, ignoreArticleId?: string) {
    if (!slug) throw AppError.validation('Slug is empty: give the article a title with letters or numbers, or set a slug')
    if (RESERVED_ARTICLE_SLUGS.has(slug)) throw AppError.conflict(`Slug "${slug}" is reserved`)
    const categories = await this.repository.listCategories(websiteId, locale, true)
    if (categories.some((category) => category.slug.toLowerCase() === slug)) {
      throw AppError.conflict(`Slug "${slug}" is already used by a category`)
    }
    const existing = await this.repository.findArticleBySlug(websiteId, locale, slug)
    if (existing && existing.id !== ignoreArticleId) throw AppError.conflict(`Slug "${slug}" is already used by another article`)
  }

  private async assertCategoryBelongs(categoryId: string, websiteId: string, locale: string) {
    const category = await this.repository.findCategoryById(categoryId)
    if (!category || category.websiteId !== websiteId || category.locale !== locale) {
      throw AppError.validation('Category does not belong to this website and locale')
    }
  }

  private async assertAuthorExists(authorId: string | null | undefined) {
    if (!authorId) return
    const author = await this.repository.findAuthorById(authorId)
    if (!author) throw AppError.validation('Author does not exist')
  }

  /** Picks the first free slug: base, base-2, base-3 … (only for generated slugs). */
  private async firstFreeSlug(websiteId: string, locale: string, base: string): Promise<string> {
    for (let attempt = 1; attempt <= 50; attempt += 1) {
      const candidate = attempt === 1 ? base : `${base}-${attempt}`
      try {
        await this.assertSlugAvailable(websiteId, locale, candidate)
        return candidate
      } catch (error) {
        if (!(error instanceof AppError) || error.code !== 'CONFLICT') throw error
      }
    }
    throw AppError.conflict('Could not find a free slug for this title')
  }

  async createArticle(actor: ActorContext, input: ArticleCreateInput, requestId: string) {
    requirePermission(actor, 'content.article.create')
    await this.checkWebsiteAccess(actor, input.websiteId)
    await this.assertCategoryBelongs(input.primaryCategoryId, input.websiteId, input.locale)
    await this.assertAuthorExists(input.authorId)
    await this.assertAuthorExists(input.reviewerId)

    let slug: string
    if (input.slug) {
      slug = input.slug
      await this.assertSlugAvailable(input.websiteId, input.locale, slug)
    } else {
      slug = await this.firstFreeSlug(input.websiteId, input.locale, slugify(input.title))
    }

    const article = await this.repository.insertArticle({
      website_id: input.websiteId,
      locale: input.locale,
      slug,
      primary_category_id: input.primaryCategoryId,
      author_id: input.authorId ?? null,
      reviewer_id: input.reviewerId ?? null,
      title: input.title,
      excerpt: input.excerpt ?? null,
      body: input.body,
      search_text: buildSearchText(input.title, input.excerpt, input.body),
      featured_media_id: input.featuredMediaId ?? null,
      cover_image_path: input.coverImagePath ?? null,
      schema_type: input.schemaType,
      is_featured: input.isFeatured,
      ...(input.deal ? { deal: input.deal } : {}),
      reading_minutes: estimateReadingMinutes(input.body),
      created_by: actor.userId,
      updated_by: actor.userId,
    })
    if (input.tagIds.length > 0) await this.repository.replaceArticleTags(article.id, input.tagIds)
    await this.repository.insertRevision(article.id, { ...snapshotOf(article), ...(input.deal ? { deal: input.deal } : {}) }, actor.userId)
    await this.audit(actor, article.websiteId, 'content.article.created', 'content_article', article.id, requestId)
    return { ...article, tagIds: input.tagIds }
  }

  async updateArticle(actor: ActorContext, id: string, input: ArticleUpdateInput, requestId: string) {
    requirePermission(actor, 'content.article.update')
    const existing = await this.loadArticle(id)
    await this.checkWebsiteAccess(actor, existing.websiteId)

    const isLive = existing.status === 'PUBLISHED' || existing.status === 'SCHEDULED'
    if (isLive && !hasPermission(actor, 'content.article.publish')) {
      throw AppError.forbidden('Editing a published or scheduled article requires content.article.publish')
    }
    if (input.expectedUpdatedAt && new Date(input.expectedUpdatedAt).getTime() !== new Date(existing.updatedAt).getTime()) {
      throw AppError.conflict('This article was saved by someone else since you opened it. Reload before saving.', {
        currentUpdatedAt: existing.updatedAt,
      })
    }

    if (input.primaryCategoryId) await this.assertCategoryBelongs(input.primaryCategoryId, existing.websiteId, existing.locale)
    if (input.authorId !== undefined) await this.assertAuthorExists(input.authorId)
    if (input.reviewerId !== undefined) await this.assertAuthorExists(input.reviewerId)

    const slugChanged = input.slug !== undefined && input.slug !== existing.slug
    if (slugChanged) await this.assertSlugAvailable(existing.websiteId, existing.locale, input.slug as string, id)

    const title = input.title ?? existing.title
    const excerpt = input.excerpt !== undefined ? input.excerpt : existing.excerpt
    const body = input.body ?? existing.body

    const row: ArticleWriteRow = { updated_by: actor.userId }
    if (input.title !== undefined) row.title = input.title
    if (slugChanged) row.slug = input.slug
    if (input.primaryCategoryId !== undefined) row.primary_category_id = input.primaryCategoryId
    if (input.authorId !== undefined) row.author_id = input.authorId
    if (input.reviewerId !== undefined) row.reviewer_id = input.reviewerId
    if (input.excerpt !== undefined) row.excerpt = input.excerpt
    if (input.body !== undefined) {
      row.body = input.body
      row.reading_minutes = estimateReadingMinutes(input.body)
    }
    if (input.featuredMediaId !== undefined) row.featured_media_id = input.featuredMediaId
    if (input.coverImagePath !== undefined) row.cover_image_path = input.coverImagePath
    if (input.schemaType !== undefined) row.schema_type = input.schemaType
    if (input.isFeatured !== undefined) row.is_featured = input.isFeatured
    if (input.deal !== undefined) row.deal = input.deal
    if (input.title !== undefined || input.excerpt !== undefined || input.body !== undefined) {
      row.search_text = buildSearchText(title, excerpt, body)
      if (existing.status === 'PUBLISHED') row.content_modified_at = new Date().toISOString()
    }

    const updated = await this.repository.updateArticle(id, row)
    if (input.tagIds !== undefined) await this.repository.replaceArticleTags(id, input.tagIds)
    if (slugChanged && existing.status === 'PUBLISHED') {
      // Old URL keeps working: /tin-tuc/[old] 301s to the new slug.
      await this.repository.recordSlugHistory({
        websiteId: existing.websiteId,
        articleId: id,
        locale: existing.locale,
        oldSlug: existing.slug,
        changedBy: actor.userId,
      })
    }
    await this.repository.insertRevision(id, { ...snapshotOf(updated), ...(input.deal !== undefined ? { deal: input.deal } : {}) }, actor.userId)
    await this.audit(actor, existing.websiteId, 'content.article.updated', 'content_article', id, requestId)
    return { ...updated, tagIds: input.tagIds ?? updated.tagIds }
  }

  /**
   * "Chủ đề dịch vụ liên quan" + "Hiển thị đến" of one article (migration
   * 0047). Same permission rule as editing the text: content.article.update,
   * plus content.article.publish when the article is live. Topics must be
   * ACTIVE topics of the article's website (an already linked topic that was
   * hidden later may stay). Saving the same values again changes nothing and
   * writes no audit entry. Returns `unavailable` before 0047 is applied.
   */
  async updateArticleServing(
    actor: ActorContext,
    id: string,
    input: { serviceTopicIds?: string[]; expiresAt?: string | null },
    requestId: string,
  ): Promise<{ status: 'saved' | 'unchanged' | 'unavailable'; topicIds: string[]; expiresAt: string | null }> {
    requirePermission(actor, 'content.article.update')
    const article = await this.loadArticle(id)
    await this.checkWebsiteAccess(actor, article.websiteId)
    if (!this.serviceTopics) return { status: 'unavailable', topicIds: [], expiresAt: null }
    const current = await this.serviceTopics.getArticleServing(id)
    const topics = current ? await this.serviceTopics.listTopics(article.websiteId) : null
    if (!current || !topics) {
      const wantsChange = (input.serviceTopicIds?.length ?? 0) > 0 || Boolean(input.expiresAt)
      if (wantsChange) throw AppError.conflict('Service topics are not available yet (migration 0047 not applied).')
      return { status: 'unavailable', topicIds: [], expiresAt: null }
    }

    const plan = input.serviceTopicIds ? planServiceTopicChange(current.topicIds, input.serviceTopicIds, topics) : { add: [], remove: [], rejected: [] }
    if (plan.rejected.length) throw AppError.validation('Service topic is hidden or does not belong to this website.', { rejected: plan.rejected })
    const expiresChanged =
      input.expiresAt !== undefined &&
      (input.expiresAt === null ? current.expiresAt !== null : current.expiresAt === null || Date.parse(input.expiresAt) !== Date.parse(current.expiresAt))
    if (!plan.add.length && !plan.remove.length && !expiresChanged) return { status: 'unchanged', ...current }

    const isLive = article.status === 'PUBLISHED' || article.status === 'SCHEDULED'
    if (isLive && !hasPermission(actor, 'content.article.publish')) {
      throw AppError.forbidden('Changing a published or scheduled article requires content.article.publish')
    }
    await this.serviceTopics.unlinkTopics(id, plan.remove)
    await this.serviceTopics.linkTopics(id, plan.add, actor.userId)
    if (expiresChanged) await this.serviceTopics.setExpiresAt(id, input.expiresAt ?? null)
    if (plan.add.length || plan.remove.length) await this.audit(actor, article.websiteId, 'content.article.service_topics_changed', 'content_article', id, requestId)
    if (expiresChanged) await this.audit(actor, article.websiteId, 'content.article.expires_at_changed', 'content_article', id, requestId)
    const topicIds = current.topicIds.filter((t) => !plan.remove.includes(t)).concat(plan.add)
    return { status: 'saved', topicIds, expiresAt: expiresChanged ? input.expiresAt ?? null : current.expiresAt }
  }

  private async transition(
    actor: ActorContext,
    id: string,
    to: ContentLifecycleStatus,
    requestId: string,
    extra: { publishedAt?: string | null; scheduledPublishAt?: string | null } = {},
  ) {
    const article = await this.loadArticle(id)
    requirePermission(actor, permissionForTransition(to, article.status))
    await this.checkWebsiteAccess(actor, article.websiteId)
    if (!canTransition(article.status, to)) {
      throw AppError.conflict(`Cannot move an article from ${article.status} to ${to}`)
    }
    // Pipeline rule (owner 14/12/2026): nobody approves a post they wrote, except Quản trị viên.
    if (to === 'APPROVED' && selfApprovalBlocked(actor, { createdBy: article.createdBy })) {
      throw new AppError('FORBIDDEN', SELF_APPROVAL_MESSAGE)
    }
    const updated = await this.repository.setArticleStatus(id, to, { ...extra, updatedBy: actor.userId })
    await this.audit(actor, article.websiteId, `content.article.${to.toLowerCase()}`, 'content_article', id, requestId)
    return updated
  }

  submitForReview(actor: ActorContext, id: string, requestId: string) {
    return this.transition(actor, id, 'IN_REVIEW', requestId)
  }

  approve(actor: ActorContext, id: string, requestId: string) {
    return this.transition(actor, id, 'APPROVED', requestId)
  }

  /**
   * "Trả lại người viết": a reviewer sends a submitted post back to draft.
   * Needs `content.article.review` (not just update) and a written reason,
   * which is kept in the step history (audit_logs.reason).
   */
  async returnToWriter(actor: ActorContext, id: string, reason: string, requestId: string) {
    const action = findAction(CONTENT_PIPELINE, 'return')!
    const article = await this.loadArticle(id)
    const blocked = blockReason(action, article.status, actor, { createdBy: article.createdBy })
    if (blocked) {
      if (!action.from.includes(article.status)) throw AppError.conflict(`Cannot move an article from ${article.status} to DRAFT`)
      throw new AppError('FORBIDDEN', `Missing permission: content.article.review`)
    }
    const checked = checkReason(action, reason)
    if (!checked.ok) throw AppError.validation(checked.message)
    await this.checkWebsiteAccess(actor, article.websiteId)
    const updated = await this.repository.setArticleStatus(id, 'DRAFT', { updatedBy: actor.userId })
    await this.audit(actor, article.websiteId, 'content.article.returned', 'content_article', id, requestId, checked.reason)
    return updated
  }

  /**
   * Immediate publish, or schedule when `scheduledPublishAt` is in the
   * future. A scheduled article is stored with status SCHEDULED and is NOT
   * public until a second publish call (or the planned cron, see the audit
   * §5.3) moves it to PUBLISHED.
   */
  async publish(actor: ActorContext, id: string, input: ArticlePublishInput, requestId: string) {
    const scheduled = input.scheduledPublishAt && new Date(input.scheduledPublishAt) > new Date()
    if (scheduled) {
      return this.transition(actor, id, 'SCHEDULED', requestId, { scheduledPublishAt: input.scheduledPublishAt })
    }
    const article = await this.loadArticle(id)
    return this.transition(actor, id, 'PUBLISHED', requestId, {
      // Re-publishing after an unpublish keeps the original date unless the editor picked one.
      publishedAt: input.publishedAt ?? article.publishedAt ?? new Date().toISOString(),
      scheduledPublishAt: null,
    })
  }

  /** Changes the "ngày đăng" of a live article. A future date hides it until then. */
  async setPublishedAt(actor: ActorContext, id: string, publishedAt: string, requestId: string) {
    requirePermission(actor, 'content.article.publish')
    const article = await this.loadArticle(id)
    await this.checkWebsiteAccess(actor, article.websiteId)
    if (article.status !== 'PUBLISHED') throw AppError.conflict('Only a published article has a publish date to change')
    if (article.publishedAt && new Date(article.publishedAt).getTime() === new Date(publishedAt).getTime()) return article
    const updated = await this.repository.updateArticle(id, { published_at: publishedAt, updated_by: actor.userId })
    await this.audit(actor, article.websiteId, 'content.article.published_at_changed', 'content_article', id, requestId)
    return updated
  }

  /** Takes a live article off the site, back to DRAFT. Its URL then returns 404. */
  unpublish(actor: ActorContext, id: string, requestId: string) {
    return this.transition(actor, id, 'DRAFT', requestId)
  }

  archive(actor: ActorContext, id: string, requestId: string) {
    return this.transition(actor, id, 'ARCHIVED', requestId)
  }

  async duplicate(actor: ActorContext, id: string, requestId: string) {
    requirePermission(actor, 'content.article.create')
    const source = await this.loadArticle(id)
    await this.checkWebsiteAccess(actor, source.websiteId)
    return this.createArticle(
      actor,
      {
        websiteId: source.websiteId,
        locale: source.locale as ArticleCreateInput['locale'],
        title: `${source.title} (bản sao)`,
        primaryCategoryId: source.primaryCategoryId,
        authorId: source.authorId ?? undefined,
        reviewerId: source.reviewerId ?? undefined,
        excerpt: source.excerpt ?? undefined,
        body: source.body,
        featuredMediaId: source.featuredMediaId ?? undefined,
        coverImagePath: source.coverImagePath ?? undefined,
        schemaType: source.schemaType,
        isFeatured: false,
        tagIds: source.tagIds,
      },
      requestId,
    )
  }

  async deleteArticle(actor: ActorContext, id: string, requestId: string) {
    requirePermission(actor, 'content.article.delete')
    const article = await this.loadArticle(id)
    await this.checkWebsiteAccess(actor, article.websiteId)
    await this.repository.softDeleteArticle(id, actor.userId)
    await this.audit(actor, article.websiteId, 'content.article.deleted', 'content_article', id, requestId)
  }

  async listRevisions(actor: ActorContext, id: string) {
    requirePermission(actor, 'content.article.read')
    const article = await this.loadArticle(id)
    await this.checkWebsiteAccess(actor, article.websiteId)
    return this.repository.listRevisions(id)
  }

  // Taxonomy ------------------------------------------------------------------

  async listCategories(actor: ActorContext, websiteId: string, locale: string) {
    requirePermission(actor, 'content.article.read')
    await this.checkWebsiteAccess(actor, websiteId)
    return this.repository.listCategories(websiteId, locale, true)
  }

  async createCategory(actor: ActorContext, input: CategoryCreateInput, requestId: string) {
    requirePermission(actor, 'content.taxonomy.manage')
    await this.checkWebsiteAccess(actor, input.websiteId)
    if (RESERVED_ARTICLE_SLUGS.has(input.slug)) throw AppError.conflict(`Slug "${input.slug}" is reserved`)
    if (input.parentId) {
      await this.assertCategoryBelongs(input.parentId, input.websiteId, input.locale)
      await this.assertCategoryParent(null, input.parentId, input.websiteId, input.locale)
    }
    const category = await this.repository.insertCategory(input)
    await this.audit(actor, input.websiteId, 'content.category.created', 'content_category', category.id, requestId)
    return category
  }

  async updateCategory(actor: ActorContext, id: string, input: CategoryUpdateInput, requestId: string) {
    requirePermission(actor, 'content.taxonomy.manage')
    const existing = await this.repository.findCategoryById(id)
    if (!existing) throw AppError.notFound('ContentCategory', id)
    await this.checkWebsiteAccess(actor, existing.websiteId)
    if (input.slug && RESERVED_ARTICLE_SLUGS.has(input.slug)) throw AppError.conflict(`Slug "${input.slug}" is reserved`)
    if (input.parentId) {
      await this.assertCategoryBelongs(input.parentId, existing.websiteId, existing.locale)
      await this.assertCategoryParent(id, input.parentId, existing.websiteId, existing.locale)
    }
    const category = await this.repository.updateCategory(id, input)
    await this.audit(actor, existing.websiteId, 'content.category.updated', 'content_category', id, requestId)
    return category
  }

  /** Categories go one level deep (parent → child). */
  private async assertCategoryParent(id: string | null, parentId: string, websiteId: string, locale: string) {
    const issue = categoryParentIssue(await this.repository.listCategories(websiteId, locale, true), id, parentId)
    if (issue === 'SELF') throw AppError.validation('A category cannot be its own parent')
    if (issue === 'NESTED_PARENT') throw AppError.validation('The parent category is itself a child category')
    if (issue === 'HAS_CHILDREN') throw AppError.validation('A category with children cannot become a child category')
  }

  async listTags(actor: ActorContext, websiteId: string, locale: string) {
    requirePermission(actor, 'content.article.read')
    await this.checkWebsiteAccess(actor, websiteId)
    return this.repository.listTags(websiteId, locale)
  }

  async createTag(actor: ActorContext, input: TagCreateInput, requestId: string) {
    if (!hasPermission(actor, 'content.taxonomy.manage')) requirePermission(actor, 'content.article.update')
    await this.checkWebsiteAccess(actor, input.websiteId)
    const slug = input.slug ?? slugify(input.name, 80)
    if (!slug) throw AppError.validation('Tag name needs letters or numbers')
    const tag = await this.repository.insertTag({ websiteId: input.websiteId, locale: input.locale, slug, name: input.name })
    await this.audit(actor, input.websiteId, 'content.tag.created', 'content_tag', tag.id, requestId)
    return tag
  }

  // Authors -------------------------------------------------------------------

  async listAuthors(actor: ActorContext) {
    requirePermission(actor, 'content.article.read')
    return this.repository.listAuthors()
  }

  async createAuthor(actor: ActorContext, input: AuthorCreateInput, requestId: string) {
    requirePermission(actor, 'content.author.manage')
    if (input.websiteId) await this.checkWebsiteAccess(actor, input.websiteId)
    const author = await this.repository.insertAuthor(input)
    await this.audit(actor, input.websiteId ?? null, 'content.author.created', 'content_author', author.id, requestId)
    return author
  }

  async updateAuthor(actor: ActorContext, id: string, input: AuthorUpdateInput, requestId: string) {
    requirePermission(actor, 'content.author.manage')
    const existing = await this.repository.findAuthorById(id)
    if (!existing) throw AppError.notFound('ContentAuthor', id)
    if (existing.websiteId) await this.checkWebsiteAccess(actor, existing.websiteId)
    const author = await this.repository.updateAuthor(id, input)
    await this.audit(actor, existing.websiteId, 'content.author.updated', 'content_author', id, requestId)
    return author
  }
}

/** The editable fields kept in each revision. */
function snapshotOf(article: ContentArticle): Record<string, unknown> {
  return {
    title: article.title,
    slug: article.slug,
    excerpt: article.excerpt,
    body: article.body,
    primaryCategoryId: article.primaryCategoryId,
    authorId: article.authorId,
    reviewerId: article.reviewerId,
    featuredMediaId: article.featuredMediaId,
    coverImagePath: article.coverImagePath,
    schemaType: article.schemaType,
    isFeatured: article.isFeatured,
    status: article.status,
  }
}
