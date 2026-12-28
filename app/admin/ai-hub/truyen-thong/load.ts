import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { newsMaxAgeOf, isProductArea, isSourceTier, isTopicChannel, type ProductArea, type SourceTier, type TopicChannel } from '@/lib/ai-marketing/config'

export type AiSource = { id: string; domain: string; name: string; tier: SourceTier; note: string; isActive: boolean }
export type AiTopic = {
  id: string
  title: string
  brief: string
  productArea: ProductArea
  linkPath: string
  postsPerWeek: number
  newsMaxAgeDays: number
  channels: TopicChannel[]
  isActive: boolean
  sortOrder: number
}

/** Session client: RLS (policies/0037) is the gate. */
export async function aiMarketingClient(): Promise<SupabaseClient> {
  return (await getServerSupabaseClient()) as unknown as SupabaseClient
}

const missing = (e: { code?: string; message: string }) => e.code === '42P01' || e.code === 'PGRST205' || /ai_marketing_/.test(e.message)

/** `ready: false` = migration 0056 is not applied yet: the page explains instead of failing. */
export async function loadSourcesAndTopics(): Promise<{ ready: boolean; sources: AiSource[]; topics: AiTopic[] }> {
  const db = await aiMarketingClient()
  const websiteId = cmsWebsiteId()
  const [s, t] = await Promise.all([
    db.from('ai_marketing_sources').select('id, domain, name, tier, note, is_active').eq('website_id', websiteId).order('tier').order('domain'),
    db.from('ai_marketing_topics').select('*').eq('website_id', websiteId).order('sort_order').order('created_at'),
  ])
  for (const r of [s, t]) {
    if (r.error) {
      if (missing(r.error)) return { ready: false, sources: [], topics: [] }
      throw new Error(r.error.message)
    }
  }
  const sources = ((s.data ?? []) as Record<string, unknown>[]).flatMap((r): AiSource[] =>
    isSourceTier(r.tier) ? [{ id: String(r.id), domain: String(r.domain), name: String(r.name), tier: r.tier, note: typeof r.note === 'string' ? r.note : '', isActive: r.is_active === true }] : [],
  )
  const topics = ((t.data ?? []) as Record<string, unknown>[]).flatMap((r): AiTopic[] =>
    isProductArea(r.product_area)
      ? [
          {
            id: String(r.id),
            title: String(r.title),
            brief: typeof r.brief === 'string' ? r.brief : '',
            productArea: r.product_area,
            linkPath: typeof r.link_path === 'string' ? r.link_path : '',
            postsPerWeek: Number(r.posts_per_week) || 0,
            newsMaxAgeDays: newsMaxAgeOf(r.news_max_age_days),
            channels: Array.isArray(r.channels) ? r.channels.filter(isTopicChannel) : [],
            isActive: r.is_active === true,
            sortOrder: Number(r.sort_order) || 0,
          },
        ]
      : [],
  )
  return { ready: true, sources, topics }
}

// ---------------------------------------------------------------------------
// PR3: runs ("Lượt soạn gần đây"), budget and the auto-run switch

export type AiRunCheck = { level: 'error' | 'warn'; code: string; message: string }
export type AiRun = {
  id: string
  topicTitle: string
  status: 'queued' | 'processing' | 'ready' | 'failed' | 'done' | 'archived'
  auto: boolean
  createdAt: string
  finishedAt: string
  costUsd: number
  searchCount: number
  checks: AiRunCheck[]
  error: string
  articleId: string
  articleTitle: string
  articleStatus: string
  noNewsReason: string
  socialCount: number
  /** "Cần sửa" note sent from Telegram. */
  editNote: string
  /** Brand cover chosen by the run (lib/brand-cover), shown as a small preview. */
  cover: { note: string; path: string } | null
  citations: { url: string; domain: string; title: string; tier: 'official' | 'news' }[]
}

function coverOf(value: unknown, currentPath: unknown): AiRun['cover'] {
  if (!value || typeof value !== 'object') return null
  const v = value as Record<string, unknown>
  const path = typeof currentPath === 'string' && currentPath ? currentPath : typeof v.path === 'string' ? v.path : ''
  return path ? { note: typeof v.note === 'string' ? v.note : '', path } : null
}

const RUN_STATUSES = ['queued', 'processing', 'ready', 'failed', 'done', 'archived'] as const

export async function loadRuns(limit = 30): Promise<AiRun[]> {
  const db = await aiMarketingClient()
  const websiteId = cmsWebsiteId()
  const { data, error } = await db
    .from('ai_marketing_jobs')
    .select('id, status, created_by, created_at, finished_at, cost_usd, search_count, checks, error, article_id, result, topic:ai_marketing_topics(title), article:content_articles(title, status, cover_image_path)')
    .eq('website_id', websiteId)
    .neq('status', 'archived')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) {
    if (missing(error)) return []
    throw new Error(error.message)
  }
  const rows = (data ?? []) as Record<string, unknown>[]
  const ids = rows.map((r) => String(r.id))
  const cites = ids.length ? await db.from('ai_marketing_citations').select('job_id, url, domain, title, tier').in('job_id', ids) : { data: [] }
  const byJob = new Map<string, AiRun['citations']>()
  for (const c of (cites.data ?? []) as { job_id: string; url: string; domain: string; title: string | null; tier: string }[]) {
    const list = byJob.get(c.job_id) ?? []
    list.push({ url: c.url, domain: c.domain, title: c.title ?? c.url, tier: c.tier === 'official' ? 'official' : 'news' })
    byJob.set(c.job_id, list)
  }
  const one = (v: unknown) => (Array.isArray(v) ? v[0] : v) as Record<string, unknown> | null | undefined
  const runs = rows.flatMap((r): AiRun[] => {
    const status = RUN_STATUSES.find((st) => st === r.status)
    if (!status) return []
    const result = (r.result ?? {}) as Record<string, unknown>
    const topic = one(r.topic)
    const article = one(r.article)
    return [
      {
        id: String(r.id),
        topicTitle: typeof topic?.title === 'string' ? topic.title : '(chủ đề đã xóa)',
        status,
        auto: r.created_by === null,
        createdAt: String(r.created_at),
        finishedAt: typeof r.finished_at === 'string' ? r.finished_at : '',
        costUsd: Number(r.cost_usd) || 0,
        searchCount: Number(r.search_count) || 0,
        checks: Array.isArray(r.checks) ? (r.checks as AiRunCheck[]).filter((c) => c && (c.level === 'error' || c.level === 'warn')) : [],
        error: typeof r.error === 'string' ? r.error : '',
        articleId: typeof r.article_id === 'string' ? r.article_id : '',
        articleTitle: typeof article?.title === 'string' ? article.title : typeof result.title === 'string' ? result.title : '',
        articleStatus: typeof article?.status === 'string' ? article.status : '',
        noNewsReason: result.noNews ? String(result.reason ?? '') : '',
        socialCount: Number(result.socialCount) || 0,
        editNote: typeof result.editNote === 'string' ? result.editNote : '',
        cover: coverOf(result.cover, article?.cover_image_path),
        citations: byJob.get(String(r.id)) ?? [],
      },
    ]
  })
  return runs
}
