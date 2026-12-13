import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js'
import type { SupabaseClientLike } from '@/shared/supabase/types'
import { mapDatabaseError } from '@/shared/errors/db-error-mapper'
import type { PaginatedResult } from '@/shared/validation/pagination'
import type {
  ContentArticle,
  ContentArticleRevision,
  ContentAuthor,
  ContentCategory,
  ContentLifecycleStatus,
  ContentTag,
} from '@/modules/content/domain/types'
import type { Deal } from '@/modules/content/schemas/deal.schema'
import type { ArticleBlock } from '@/modules/content/schemas/content.schema'
import type {
  AuthorCreateInput,
  AuthorUpdateInput,
  CategoryCreateInput,
  CategoryUpdateInput,
} from '@/modules/content/schemas/content.schema'

/**
 * The content_* tables (database/migrations/0020_content_hub.sql) are not
 * in shared/supabase/database.types.ts yet: that file is generated from the
 * live database and must not be hand-edited, and 0020 has not been applied
 * there. This repository therefore talks to an untyped view of the same
 * client and maps every row explicitly below. Once 0020 is applied, re-run
 * `supabase gen types` and drop the `untyped()` cast.
 */
function untyped(client: SupabaseClientLike | SupabaseClient): SupabaseClient {
  return client as unknown as SupabaseClient
}

export type ArticleWriteRow = {
  website_id?: string
  locale?: string
  slug?: string
  primary_category_id?: string
  author_id?: string | null
  reviewer_id?: string | null
  title?: string
  excerpt?: string | null
  body?: ArticleBlock[]
  search_text?: string
  featured_media_id?: string | null
  cover_image_path?: string | null
  /** content_articles.deal (migration 0023). Written only when set, so older databases keep working. */
  deal?: Deal | null
  schema_type?: string
  is_featured?: boolean
  reading_minutes?: number | null
  content_modified_at?: string | null
  published_at?: string | null
  created_by?: string
  updated_by?: string
}

export type ArticleListFilter = {
  websiteId: string
  locale: string
  status?: ContentLifecycleStatus
  categoryId?: string
  search?: string
  page: number
  pageSize: number
}

export type PublicArticleListFilter = {
  websiteId: string
  locale: string
  categoryId?: string
  search?: string
  excludeId?: string
  page: number
  pageSize: number
}

export interface ContentRepository {
  listArticles(filter: ArticleListFilter): Promise<PaginatedResult<ContentArticle>>
  findArticleById(id: string): Promise<ContentArticle | null>
  findArticleBySlug(websiteId: string, locale: string, slug: string): Promise<ContentArticle | null>
  insertArticle(row: ArticleWriteRow): Promise<ContentArticle>
  updateArticle(id: string, row: ArticleWriteRow): Promise<ContentArticle>
  setArticleStatus(
    id: string,
    status: ContentLifecycleStatus,
    extra: { publishedAt?: string | null; scheduledPublishAt?: string | null; updatedBy: string },
  ): Promise<ContentArticle>
  softDeleteArticle(id: string, updatedBy: string): Promise<void>
  replaceArticleTags(articleId: string, tagIds: string[]): Promise<void>
  listRevisions(articleId: string): Promise<ContentArticleRevision[]>
  insertRevision(articleId: string, snapshot: Record<string, unknown>, createdBy: string): Promise<ContentArticleRevision>

  listCategories(websiteId: string, locale: string, includeInactive?: boolean): Promise<ContentCategory[]>
  findCategoryById(id: string): Promise<ContentCategory | null>
  insertCategory(input: CategoryCreateInput): Promise<ContentCategory>
  updateCategory(id: string, input: CategoryUpdateInput): Promise<ContentCategory>

  listTags(websiteId: string, locale: string): Promise<ContentTag[]>
  insertTag(row: { websiteId: string; locale: string; slug: string; name: string }): Promise<ContentTag>

  listAuthors(): Promise<ContentAuthor[]>
  findAuthorById(id: string): Promise<ContentAuthor | null>
  insertAuthor(input: AuthorCreateInput): Promise<ContentAuthor>
  updateAuthor(id: string, input: AuthorUpdateInput): Promise<ContentAuthor>

  /** Public, RLS-gated: only PUBLISHED rows with published_at <= now(). */
  listPublishedArticles(filter: PublicArticleListFilter): Promise<PaginatedResult<ContentArticle>>
  findPublishedArticleBySlug(websiteId: string, locale: string, slug: string): Promise<ContentArticle | null>
  countPublishedByCategory(websiteId: string, locale: string): Promise<Map<string, number>>
  /** Media storage paths for PUBLIC assets, keyed by media id. */
  findPublicMediaPaths(ids: string[]): Promise<Map<string, { storagePath: string; altText: string | null }>>
  findSlugRedirect(websiteId: string, locale: string, oldSlug: string): Promise<string | null>
  recordSlugHistory(entry: { websiteId: string; articleId: string; locale: string; oldSlug: string; changedBy: string }): Promise<void>
}

type ArticleRow = {
  id: string
  website_id: string
  locale: string
  slug: string
  primary_category_id: string
  author_id: string | null
  reviewer_id: string | null
  status: ContentLifecycleStatus
  title: string
  excerpt: string | null
  body: unknown
  featured_media_id: string | null
  cover_image_path: string | null
  schema_type: ContentArticle['schemaType']
  is_featured: boolean
  reading_minutes: number | null
  scheduled_publish_at: string | null
  published_at: string | null
  content_modified_at: string | null
  created_by?: string | null
  created_at: string
  updated_at: string
  deleted_at: string | null
  content_article_tags?: { tag_id: string }[]
}

const ARTICLE_COLUMNS =
  'id, website_id, locale, slug, primary_category_id, author_id, reviewer_id, status, title, excerpt, body, featured_media_id, cover_image_path, schema_type, is_featured, reading_minutes, scheduled_publish_at, published_at, content_modified_at, created_by, created_at, updated_at, deleted_at, content_article_tags(tag_id)'

/** Listing rows skip the (potentially large) body. */
const ARTICLE_LIST_COLUMNS = ARTICLE_COLUMNS.replace(' body,', '')

const mapArticle = (r: ArticleRow): ContentArticle => ({
  id: r.id,
  websiteId: r.website_id,
  locale: r.locale,
  slug: r.slug,
  primaryCategoryId: r.primary_category_id,
  authorId: r.author_id,
  reviewerId: r.reviewer_id,
  status: r.status,
  title: r.title,
  excerpt: r.excerpt,
  body: Array.isArray(r.body) ? (r.body as ArticleBlock[]) : [],
  featuredMediaId: r.featured_media_id,
  coverImagePath: r.cover_image_path ?? null,
  schemaType: r.schema_type,
  isFeatured: r.is_featured,
  readingMinutes: r.reading_minutes,
  scheduledPublishAt: r.scheduled_publish_at,
  publishedAt: r.published_at,
  contentModifiedAt: r.content_modified_at,
  tagIds: (r.content_article_tags ?? []).map((t) => t.tag_id),
  createdBy: r.created_by ?? null,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  deletedAt: r.deleted_at,
})

type CategoryRow = {
  id: string
  website_id: string
  parent_id: string | null
  locale: string
  slug: string
  name: string
  description: string | null
  position: number
  status: ContentCategory['status']
  /** Migration 0023; absent on databases without it. */
  landing?: unknown
}
const mapCategory = (r: CategoryRow): ContentCategory => ({
  id: r.id,
  websiteId: r.website_id,
  parentId: r.parent_id,
  locale: r.locale,
  slug: r.slug,
  name: r.name,
  description: r.description,
  position: r.position,
  status: r.status,
  landing: r.landing ?? null,
})

type TagRow = { id: string; website_id: string; locale: string; slug: string; name: string }
const mapTag = (r: TagRow): ContentTag => ({ id: r.id, websiteId: r.website_id, locale: r.locale, slug: r.slug, name: r.name })

type AuthorRow = {
  id: string
  website_id: string | null
  user_id: string | null
  slug: string
  display_name: string
  avatar_media_id: string | null
  position_title: string | null
  bio: string | null
  expertise: string[] | null
  same_as: string[] | null
  status: ContentAuthor['status']
}
const mapAuthor = (r: AuthorRow): ContentAuthor => ({
  id: r.id,
  websiteId: r.website_id,
  userId: r.user_id,
  slug: r.slug,
  displayName: r.display_name,
  avatarMediaId: r.avatar_media_id,
  positionTitle: r.position_title,
  bio: r.bio,
  expertise: r.expertise ?? [],
  sameAs: r.same_as ?? [],
  status: r.status,
})

type RevisionRow = { id: string; article_id: string; revision_number: number; snapshot: unknown; created_by: string | null; created_at: string }
const mapRevision = (r: RevisionRow): ContentArticleRevision => ({
  id: r.id,
  articleId: r.article_id,
  revisionNumber: r.revision_number,
  snapshot: (r.snapshot ?? {}) as Record<string, unknown>,
  createdBy: r.created_by,
  createdAt: r.created_at,
})

function fail(error: PostgrestError, context: string): never {
  throw mapDatabaseError(error, context)
}

/** Escapes PostgREST `or`/`ilike` metacharacters in free-text search. */
function searchPattern(search: string): string {
  return `%${search.replace(/[%_,()\\*]/g, ' ').trim()}%`
}

export class SupabaseContentRepository implements ContentRepository {
  private readonly db: SupabaseClient

  constructor(client: SupabaseClientLike | SupabaseClient) {
    this.db = untyped(client)
  }

  async listArticles(filter: ArticleListFilter): Promise<PaginatedResult<ContentArticle>> {
    const from = (filter.page - 1) * filter.pageSize
    let query = this.db
      .from('content_articles')
      .select(ARTICLE_LIST_COLUMNS, { count: 'exact' })
      .eq('website_id', filter.websiteId)
      .eq('locale', filter.locale)
      .is('deleted_at', null)
      .order('updated_at', { ascending: false })
      .range(from, from + filter.pageSize - 1)
    if (filter.status) query = query.eq('status', filter.status)
    if (filter.categoryId) query = query.eq('primary_category_id', filter.categoryId)
    if (filter.search) query = query.ilike('search_text', searchPattern(filter.search))
    const { data, error, count } = await query
    if (error) fail(error, 'ContentArticle')
    return { items: (data as unknown as ArticleRow[]).map(mapArticle), page: filter.page, pageSize: filter.pageSize, total: count ?? 0 }
  }

  async findArticleById(id: string): Promise<ContentArticle | null> {
    const { data, error } = await this.db.from('content_articles').select(ARTICLE_COLUMNS).eq('id', id).is('deleted_at', null).maybeSingle()
    if (error) fail(error, 'ContentArticle')
    return data ? mapArticle(data as unknown as ArticleRow) : null
  }

  async findArticleBySlug(websiteId: string, locale: string, slug: string): Promise<ContentArticle | null> {
    const { data, error } = await this.db
      .from('content_articles')
      .select(ARTICLE_COLUMNS)
      .eq('website_id', websiteId)
      .eq('locale', locale)
      .ilike('slug', slug)
      .is('deleted_at', null)
      .maybeSingle()
    if (error) fail(error, 'ContentArticle')
    return data ? mapArticle(data as unknown as ArticleRow) : null
  }

  async insertArticle(row: ArticleWriteRow): Promise<ContentArticle> {
    const { data, error } = await this.db.from('content_articles').insert(row).select(ARTICLE_COLUMNS).single()
    if (error) fail(error, 'ContentArticle')
    return mapArticle(data as unknown as ArticleRow)
  }

  async updateArticle(id: string, row: ArticleWriteRow): Promise<ContentArticle> {
    const { data, error } = await this.db.from('content_articles').update(row).eq('id', id).select(ARTICLE_COLUMNS).single()
    if (error) fail(error, 'ContentArticle')
    return mapArticle(data as unknown as ArticleRow)
  }

  async setArticleStatus(
    id: string,
    status: ContentLifecycleStatus,
    extra: { publishedAt?: string | null; scheduledPublishAt?: string | null; updatedBy: string },
  ): Promise<ContentArticle> {
    const patch: Record<string, unknown> = { status, updated_by: extra.updatedBy }
    if (extra.publishedAt !== undefined) patch.published_at = extra.publishedAt
    if (extra.scheduledPublishAt !== undefined) patch.scheduled_publish_at = extra.scheduledPublishAt
    const { data, error } = await this.db.from('content_articles').update(patch).eq('id', id).select(ARTICLE_COLUMNS).single()
    if (error) fail(error, 'ContentArticle')
    return mapArticle(data as unknown as ArticleRow)
  }

  async softDeleteArticle(id: string, updatedBy: string): Promise<void> {
    const { error } = await this.db.from('content_articles').update({ deleted_at: new Date().toISOString(), updated_by: updatedBy }).eq('id', id)
    if (error) fail(error, 'ContentArticle')
  }

  async replaceArticleTags(articleId: string, tagIds: string[]): Promise<void> {
    const { error: deleteError } = await this.db.from('content_article_tags').delete().eq('article_id', articleId)
    if (deleteError) fail(deleteError, 'ContentArticleTag')
    if (tagIds.length === 0) return
    const { error } = await this.db.from('content_article_tags').insert(tagIds.map((tagId) => ({ article_id: articleId, tag_id: tagId })))
    if (error) fail(error, 'ContentArticleTag')
  }

  async listRevisions(articleId: string): Promise<ContentArticleRevision[]> {
    const { data, error } = await this.db
      .from('content_article_revisions')
      .select('*')
      .eq('article_id', articleId)
      .order('revision_number', { ascending: false })
      .limit(100)
    if (error) fail(error, 'ContentArticleRevision')
    return (data as RevisionRow[]).map(mapRevision)
  }

  async insertRevision(articleId: string, snapshot: Record<string, unknown>, createdBy: string): Promise<ContentArticleRevision> {
    const { data: last, error: lastError } = await this.db
      .from('content_article_revisions')
      .select('revision_number')
      .eq('article_id', articleId)
      .order('revision_number', { ascending: false })
      .limit(1)
      .maybeSingle()
    if (lastError) fail(lastError, 'ContentArticleRevision')
    const next = ((last as { revision_number: number } | null)?.revision_number ?? 0) + 1
    const { data, error } = await this.db
      .from('content_article_revisions')
      .insert({ article_id: articleId, revision_number: next, snapshot, created_by: createdBy })
      .select('*')
      .single()
    if (error) fail(error, 'ContentArticleRevision')
    return mapRevision(data as RevisionRow)
  }

  async listCategories(websiteId: string, locale: string, includeInactive = false): Promise<ContentCategory[]> {
    let query = this.db
      .from('content_categories')
      .select('*')
      .eq('website_id', websiteId)
      .eq('locale', locale)
      .is('deleted_at', null)
      .order('position', { ascending: true })
    if (!includeInactive) query = query.eq('status', 'ACTIVE')
    const { data, error } = await query
    if (error) fail(error, 'ContentCategory')
    return (data as CategoryRow[]).map(mapCategory)
  }

  async findCategoryById(id: string): Promise<ContentCategory | null> {
    const { data, error } = await this.db.from('content_categories').select('*').eq('id', id).is('deleted_at', null).maybeSingle()
    if (error) fail(error, 'ContentCategory')
    return data ? mapCategory(data as CategoryRow) : null
  }

  async insertCategory(input: CategoryCreateInput): Promise<ContentCategory> {
    const { data, error } = await this.db
      .from('content_categories')
      .insert({
        website_id: input.websiteId,
        locale: input.locale,
        parent_id: input.parentId ?? null,
        slug: input.slug,
        name: input.name,
        description: input.description ?? null,
        position: input.position,
      })
      .select('*')
      .single()
    if (error) fail(error, 'ContentCategory')
    return mapCategory(data as CategoryRow)
  }

  async updateCategory(id: string, input: CategoryUpdateInput): Promise<ContentCategory> {
    const patch: Record<string, unknown> = {}
    if (input.parentId !== undefined) patch.parent_id = input.parentId
    if (input.slug !== undefined) patch.slug = input.slug
    if (input.name !== undefined) patch.name = input.name
    if (input.description !== undefined) patch.description = input.description
    if (input.position !== undefined) patch.position = input.position
    if (input.status !== undefined) patch.status = input.status
    if (input.landing !== undefined) patch.landing = input.landing
    const { data, error } = await this.db.from('content_categories').update(patch).eq('id', id).select('*').single()
    if (error) fail(error, 'ContentCategory')
    return mapCategory(data as CategoryRow)
  }

  async listTags(websiteId: string, locale: string): Promise<ContentTag[]> {
    const { data, error } = await this.db.from('content_tags').select('*').eq('website_id', websiteId).eq('locale', locale).order('name')
    if (error) fail(error, 'ContentTag')
    return (data as TagRow[]).map(mapTag)
  }

  async insertTag(row: { websiteId: string; locale: string; slug: string; name: string }): Promise<ContentTag> {
    const { data, error } = await this.db
      .from('content_tags')
      .insert({ website_id: row.websiteId, locale: row.locale, slug: row.slug, name: row.name })
      .select('*')
      .single()
    if (error) fail(error, 'ContentTag')
    return mapTag(data as TagRow)
  }

  async listAuthors(): Promise<ContentAuthor[]> {
    const { data, error } = await this.db.from('content_authors').select('*').order('display_name')
    if (error) fail(error, 'ContentAuthor')
    return (data as AuthorRow[]).map(mapAuthor)
  }

  async findAuthorById(id: string): Promise<ContentAuthor | null> {
    const { data, error } = await this.db.from('content_authors').select('*').eq('id', id).maybeSingle()
    if (error) fail(error, 'ContentAuthor')
    return data ? mapAuthor(data as AuthorRow) : null
  }

  async insertAuthor(input: AuthorCreateInput): Promise<ContentAuthor> {
    const { data, error } = await this.db
      .from('content_authors')
      .insert({
        website_id: input.websiteId ?? null,
        user_id: input.userId ?? null,
        slug: input.slug,
        display_name: input.displayName,
        avatar_media_id: input.avatarMediaId ?? null,
        position_title: input.positionTitle ?? null,
        bio: input.bio ?? null,
        expertise: input.expertise,
        same_as: input.sameAs,
      })
      .select('*')
      .single()
    if (error) fail(error, 'ContentAuthor')
    return mapAuthor(data as AuthorRow)
  }

  async updateAuthor(id: string, input: AuthorUpdateInput): Promise<ContentAuthor> {
    const patch: Record<string, unknown> = {}
    if (input.userId !== undefined) patch.user_id = input.userId
    if (input.slug !== undefined) patch.slug = input.slug
    if (input.displayName !== undefined) patch.display_name = input.displayName
    if (input.avatarMediaId !== undefined) patch.avatar_media_id = input.avatarMediaId
    if (input.positionTitle !== undefined) patch.position_title = input.positionTitle
    if (input.bio !== undefined) patch.bio = input.bio
    if (input.expertise !== undefined) patch.expertise = input.expertise
    if (input.sameAs !== undefined) patch.same_as = input.sameAs
    if (input.status !== undefined) patch.status = input.status
    const { data, error } = await this.db.from('content_authors').update(patch).eq('id', id).select('*').single()
    if (error) fail(error, 'ContentAuthor')
    return mapAuthor(data as AuthorRow)
  }

  async listPublishedArticles(filter: PublicArticleListFilter): Promise<PaginatedResult<ContentArticle>> {
    const from = (filter.page - 1) * filter.pageSize
    // Same conditions as the RLS policy, repeated here as defense in depth.
    let query = this.db
      .from('content_articles')
      .select(ARTICLE_LIST_COLUMNS, { count: 'exact' })
      .eq('website_id', filter.websiteId)
      .eq('locale', filter.locale)
      .eq('status', 'PUBLISHED')
      .lte('published_at', new Date().toISOString())
      .is('deleted_at', null)
      .order('is_featured', { ascending: false })
      .order('published_at', { ascending: false })
      .range(from, from + filter.pageSize - 1)
    if (filter.categoryId) query = query.eq('primary_category_id', filter.categoryId)
    if (filter.search) query = query.ilike('search_text', searchPattern(filter.search))
    if (filter.excludeId) query = query.neq('id', filter.excludeId)
    const { data, error, count } = await query
    if (error) fail(error, 'ContentArticle')
    return { items: (data as unknown as ArticleRow[]).map(mapArticle), page: filter.page, pageSize: filter.pageSize, total: count ?? 0 }
  }

  /**
   * Public block of a service page (migration 0047): published, not deleted,
   * not past "Hiển thị đến" (expires_at), among the given ids. Featured
   * first, then newest, then id (stable tie-break). Not part of the
   * ContentRepository interface: only the public reader uses it.
   */
  async listPublishedArticlesByIds(websiteId: string, locale: string, ids: string[], limit: number): Promise<ContentArticle[]> {
    if (ids.length === 0) return []
    const now = new Date().toISOString()
    const { data, error } = await this.db
      .from('content_articles')
      .select(ARTICLE_LIST_COLUMNS)
      .eq('website_id', websiteId)
      .eq('locale', locale)
      .eq('status', 'PUBLISHED')
      .lte('published_at', now)
      .is('deleted_at', null)
      .in('id', ids.slice(0, 300))
      .or(`expires_at.is.null,expires_at.gt.${now}`)
      .order('is_featured', { ascending: false })
      .order('published_at', { ascending: false })
      .order('id', { ascending: true })
      .limit(limit)
    if (error) fail(error, 'ContentArticle')
    return (data as unknown as ArticleRow[]).map(mapArticle)
  }

  async findPublishedArticleBySlug(websiteId: string, locale: string, slug: string): Promise<ContentArticle | null> {
    const { data, error } = await this.db
      .from('content_articles')
      .select(ARTICLE_COLUMNS)
      .eq('website_id', websiteId)
      .eq('locale', locale)
      .ilike('slug', slug)
      .eq('status', 'PUBLISHED')
      .lte('published_at', new Date().toISOString())
      .is('deleted_at', null)
      .maybeSingle()
    if (error) fail(error, 'ContentArticle')
    return data ? mapArticle(data as unknown as ArticleRow) : null
  }

  async countPublishedByCategory(websiteId: string, locale: string): Promise<Map<string, number>> {
    const { data, error } = await this.db
      .from('content_articles')
      .select('primary_category_id')
      .eq('website_id', websiteId)
      .eq('locale', locale)
      .eq('status', 'PUBLISHED')
      .lte('published_at', new Date().toISOString())
      .is('deleted_at', null)
    if (error) fail(error, 'ContentArticle')
    const counts = new Map<string, number>()
    for (const row of data as { primary_category_id: string }[]) {
      counts.set(row.primary_category_id, (counts.get(row.primary_category_id) ?? 0) + 1)
    }
    return counts
  }

  async findPublicMediaPaths(ids: string[]): Promise<Map<string, { storagePath: string; altText: string | null }>> {
    const result = new Map<string, { storagePath: string; altText: string | null }>()
    if (ids.length === 0) return result
    const { data, error } = await this.db
      .from('media_assets')
      .select('id, storage_path, alt_text')
      .in('id', ids)
      .eq('visibility', 'PUBLIC')
      .is('deleted_at', null)
    if (error) fail(error, 'MediaAsset')
    for (const row of data as { id: string; storage_path: string; alt_text: string | null }[]) {
      result.set(row.id, { storagePath: row.storage_path, altText: row.alt_text })
    }
    return result
  }

  async findSlugRedirect(websiteId: string, locale: string, oldSlug: string): Promise<string | null> {
    const { data, error } = await this.db
      .from('slug_history')
      .select('entity_id')
      .eq('website_id', websiteId)
      .eq('old_locale', locale)
      .eq('entity_type', 'content_article')
      .ilike('old_slug', oldSlug)
      .order('changed_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    // slug_history is staff-read only under RLS; an anonymous caller simply
    // gets no row, which is the same as "no redirect".
    if (error || !data) return null
    const article = await this.findPublishedArticleBySlugById((data as { entity_id: string }).entity_id)
    return article?.slug ?? null
  }

  async recordSlugHistory(entry: { websiteId: string; articleId: string; locale: string; oldSlug: string; changedBy: string }): Promise<void> {
    const { error } = await this.db.from('slug_history').insert({
      website_id: entry.websiteId,
      entity_type: 'content_article',
      entity_id: entry.articleId,
      old_locale: entry.locale,
      old_slug: entry.oldSlug,
      changed_by: entry.changedBy,
    })
    if (error) fail(error, 'SlugHistory')
  }

  private async findPublishedArticleBySlugById(id: string): Promise<{ slug: string } | null> {
    const { data } = await this.db
      .from('content_articles')
      .select('slug')
      .eq('id', id)
      .eq('status', 'PUBLISHED')
      .is('deleted_at', null)
      .maybeSingle()
    return (data as { slug: string } | null) ?? null
  }
}
