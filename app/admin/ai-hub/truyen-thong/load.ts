import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { isProductArea, isSourceTier, isTopicChannel, type ProductArea, type SourceTier, type TopicChannel } from '@/lib/ai-marketing/config'

export type AiSource = { id: string; domain: string; name: string; tier: SourceTier; note: string; isActive: boolean }
export type AiTopic = {
  id: string
  title: string
  brief: string
  productArea: ProductArea
  linkPath: string
  postsPerWeek: number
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
    db.from('ai_marketing_topics').select('id, title, brief, product_area, link_path, posts_per_week, channels, is_active, sort_order').eq('website_id', websiteId).order('sort_order').order('created_at'),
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
            channels: Array.isArray(r.channels) ? r.channels.filter(isTopicChannel) : [],
            isActive: r.is_active === true,
            sortOrder: Number(r.sort_order) || 0,
          },
        ]
      : [],
  )
  return { ready: true, sources, topics }
}
