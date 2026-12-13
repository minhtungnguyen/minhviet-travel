import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { getContentService } from '@/lib/content/get-content-service'
import { bodyImageMediaIds } from '@/lib/content/media-sizes'
import { DEAL_CATEGORY_SLUG } from '@/lib/deals/deal-config'
import type { ContentLifecycleStatus } from '@/modules/content/domain/types'
import type { ServiceTopic } from '@/modules/content/domain/service-topics'
import { ServiceTopicRepository } from '@/modules/content/infrastructure/service-topic.repository'
import { loadContentPipelineView } from '@/lib/pipelines/load-views'
import { selfApprovalBlocked } from '@/lib/pipelines/evaluate'

export type NewsCategory = {
  id: string
  slug: string
  name: string
  description: string | null
  position: number
  status: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED'
  articleCount: number
}

export type NewsArticleRow = {
  id: string
  slug: string
  title: string
  status: ContentLifecycleStatus
  categoryId: string
  isFeatured: boolean
  publishedAt: string | null
  updatedAt: string
  coverUrl: string | null
  /** Linked "Chủ đề dịch vụ" ids (empty before migration 0047). */
  serviceTopicIds: string[]
}

export type NewsAuthor = { id: string; name: string }

export const NEWS_STATUSES: ContentLifecycleStatus[] = ['DRAFT', 'IN_REVIEW', 'APPROVED', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED']

const MEDIA_BASE = () => `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/media-public/`
const encodePath = (path: string) => MEDIA_BASE() + path.split('/').map(encodeURIComponent).join('/')

/**
 * Admin → Tin tức context, read as the signed-in user (RLS). Promotions
 * live in the same tables but are managed in Admin → Ưu đãi, so the
 * "uu-dai" category is left out here.
 */
export async function loadNewsAdmin() {
  const actor = await resolveActor()
  const supabase = await getServerSupabaseClient()
  const db = supabase as unknown as SupabaseClient
  const can = {
    read: hasPermission(actor, 'content.article.read'),
    create: hasPermission(actor, 'content.article.create'),
    update: hasPermission(actor, 'content.article.update'),
    review: hasPermission(actor, 'content.article.review'),
    publish: hasPermission(actor, 'content.article.publish'),
    delete: hasPermission(actor, 'content.article.delete'),
    taxonomy: hasPermission(actor, 'content.taxonomy.manage'),
    seo: hasPermission(actor, 'seo.metadata.update'),
  }

  const { data: websites } = await db.from('websites').select('id, name, domain').is('deleted_at', null).order('created_at')
  const website = (websites ?? []).find((w) => /minhviettravel/i.test(String(w.domain ?? ''))) ?? websites?.[0] ?? null

  let categories: NewsCategory[] = []
  let dealCategoryId: string | null = null
  let schemaReady = true
  if (website) {
    const { data, error } = await db
      .from('content_categories')
      .select('id, slug, name, description, position, status')
      .eq('website_id', website.id)
      .eq('locale', 'vi')
      .is('deleted_at', null)
      .order('position')
    if (error) schemaReady = false
    else {
      const rows = (data ?? []) as Omit<NewsCategory, 'articleCount'>[]
      dealCategoryId = rows.find((c) => c.slug.toLowerCase() === DEAL_CATEGORY_SLUG)?.id ?? null
      const { data: counts } = await db.from('content_articles').select('primary_category_id').eq('website_id', website.id).is('deleted_at', null).limit(5000)
      const tally = new Map<string, number>()
      for (const r of (counts ?? []) as { primary_category_id: string }[]) tally.set(r.primary_category_id, (tally.get(r.primary_category_id) ?? 0) + 1)
      categories = rows.filter((c) => c.id !== dealCategoryId).map((c) => ({ ...c, articleCount: tally.get(c.id) ?? 0 }))
    }
  }

  // "Chủ đề dịch vụ liên quan" (migration 0047): null = not applied yet, the editor hides the field.
  const serviceTopics: ServiceTopic[] | null = website ? await new ServiceTopicRepository(db).listTopics(website.id).catch(() => null) : null

  return { actor, db, can, website: website as { id: string; name: string } | null, categories, dealCategoryId, schemaReady, serviceTopics }
}

export async function listNewsArticles(
  ctx: Awaited<ReturnType<typeof loadNewsAdmin>>,
  filter: { categoryId?: string; status?: ContentLifecycleStatus; q?: string; topicId?: string },
): Promise<{ rows: NewsArticleRow[]; statusCounts: Record<string, number> }> {
  if (!ctx.website) return { rows: [], statusCounts: {} }
  let query = ctx.db
    .from('content_articles')
    .select('id, slug, title, status, primary_category_id, is_featured, published_at, updated_at, featured_media_id, cover_image_path')
    .eq('website_id', ctx.website.id)
    .eq('locale', 'vi')
    .is('deleted_at', null)
    .order('updated_at', { ascending: false })
    .limit(500)
  if (ctx.dealCategoryId) query = query.neq('primary_category_id', ctx.dealCategoryId)
  if (filter.categoryId) query = query.eq('primary_category_id', filter.categoryId)
  const q = filter.q?.trim()
  if (q) query = query.ilike('title', `%${q.replace(/[%,()]/g, ' ')}%`)
  const { data, error } = await query
  if (error) throw error

  const topicRepo = new ServiceTopicRepository(ctx.db)
  const fetched = (data ?? []) as Record<string, unknown>[]
  const topicMap = (await topicRepo.listTopicIdsByArticle(fetched.map((r) => r.id as string)).catch(() => null)) ?? new Map<string, string[]>()
  const all = filter.topicId ? fetched.filter((r) => topicMap.get(r.id as string)?.includes(filter.topicId as string)) : fetched
  const statusCounts: Record<string, number> = {}
  for (const r of all) statusCounts[r.status as string] = (statusCounts[r.status as string] ?? 0) + 1
  const rows = filter.status ? all.filter((r) => r.status === filter.status) : all

  const mediaIds = [...new Set(rows.map((r) => r.featured_media_id as string | null).filter((v): v is string => Boolean(v)))]
  const mediaPaths = new Map<string, string>()
  if (mediaIds.length) {
    const { data: media } = await ctx.db.from('media_assets').select('id, storage_path').in('id', mediaIds)
    for (const m of (media ?? []) as { id: string; storage_path: string }[]) mediaPaths.set(m.id, encodePath(m.storage_path))
  }

  return {
    statusCounts,
    rows: rows.map((r) => ({
      id: r.id as string,
      slug: r.slug as string,
      title: r.title as string,
      status: r.status as ContentLifecycleStatus,
      categoryId: r.primary_category_id as string,
      isFeatured: Boolean(r.is_featured),
      publishedAt: (r.published_at as string | null) ?? null,
      updatedAt: r.updated_at as string,
      coverUrl: (r.featured_media_id ? mediaPaths.get(r.featured_media_id as string) : null) ?? (r.cover_image_path as string | null) ?? null,
      serviceTopicIds: topicMap.get(r.id as string) ?? [],
    })),
  }
}

export async function listNewsAuthors(db: SupabaseClient): Promise<NewsAuthor[]> {
  const { data } = await db.from('content_authors').select('id, display_name').eq('status', 'ACTIVE').order('display_name')
  return ((data ?? []) as { id: string; display_name: string }[]).map((a) => ({ id: a.id, name: a.display_name }))
}

export type NewsSeo = { title: string; description: string }

export async function loadAdminNewsArticle(id: string) {
  const ctx = await loadNewsAdmin()
  const service = await getContentService()
  const article = await service.getArticle(ctx.actor, id)
  const [{ data: seoRow }, authors, coverUrl, serving, pipeline] = await Promise.all([
    ctx.db.from('seo_metadata').select('title, meta_description').eq('entity_type', 'content_article').eq('entity_id', id).eq('locale', 'vi').maybeSingle(),
    listNewsAuthors(ctx.db),
    article.featuredMediaId
      ? ctx.db
          .from('media_assets')
          .select('storage_path')
          .eq('id', article.featuredMediaId)
          .maybeSingle()
          .then(({ data }) => (data ? encodePath((data as { storage_path: string }).storage_path) : null))
      : Promise.resolve(article.coverImagePath),
    new ServiceTopicRepository(ctx.db).getArticleServing(id).catch(() => null),
    // The article was just read through the session client, so its history may be shown.
    loadContentPipelineView(ctx.actor, article),
  ])
  const seo = seoRow as { title: string | null; meta_description: string | null } | null
  // URL + pixel size of the photos in the body, for the "Ảnh trong bài" preview.
  const bodyIds = [...new Set(bodyImageMediaIds(article.body))]
  const bodyMedia: Record<string, { url: string; width: number | null; height: number | null }> = {}
  if (bodyIds.length) {
    const { data } = await ctx.db.from('media_assets').select('id, storage_path, width, height').in('id', bodyIds)
    for (const m of (data ?? []) as { id: string; storage_path: string; width: number | null; height: number | null }[]) {
      bodyMedia[m.id] = { url: encodePath(m.storage_path), width: m.width, height: m.height }
    }
  }
  return {
    ...ctx,
    article,
    authors,
    coverUrl,
    bodyMedia,
    /** null = migration 0047 not applied (fields hidden). */
    serving,
    pipeline,
    /** Writer who may publish but not approve their own post (Pipeline rule). */
    ownPostLocked: selfApprovalBlocked(ctx.actor, { createdBy: article.createdBy }),
    seo: { title: seo?.title ?? '', description: seo?.meta_description ?? '' } satisfies NewsSeo,
  }
}
