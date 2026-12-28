import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { isShareChannel, utmSourceOf, type ShareChannel } from '@/lib/share-kit/share-kit'

/** What a lead needs to know about the post that brought the customer. */
export type PostRef = { code: string; title: string; channel: ShareChannel; campaign: string }

const COLUMNS = 'post_code, content_title, channel, utm_campaign'
const toRef = (r: Record<string, unknown>): PostRef | null =>
  isShareChannel(r.channel) ? { code: String(r.post_code), title: String(r.content_title ?? ''), channel: r.channel, campaign: String(r.utm_campaign ?? '') } : null

/**
 * Service role: people who answer customers may have no Share Kit access, and
 * these four fields are on the public post anyway. Callers check the lead
 * permission first. Migration 0075 not applied = nothing found.
 */
const posts = () => (getAdminSupabaseClient() as unknown as SupabaseClient).from('share_kit_posts').select(COLUMNS).eq('website_id', cmsWebsiteId())

/** The first of these codes that belongs to a real post. */
export async function findPostByCodes(codes: string[]): Promise<PostRef | null> {
  if (codes.length === 0) return null
  const { data, error } = await posts().in('post_code', codes)
  if (error || !data) return null
  const refs = (data as Record<string, unknown>[]).map(toRef)
  return codes.map((c) => refs.find((r) => r?.code === c)).find(Boolean) ?? null
}

/** Posts to pick from in "Khách đến từ bài nào"; null before migration 0075 (the field is hidden). */
export async function listPostRefs(): Promise<PostRef[] | null> {
  const { data, error } = await posts().in('status', ['approved', 'shared']).order('updated_at', { ascending: false }).limit(100)
  if (error || !data) return null
  return (data as Record<string, unknown>[]).map(toRef).filter((r): r is PostRef => r !== null)
}

/** The same columns a lead from the website fills, so one report counts both. */
export const postUtm = (p: PostRef) => ({ utm_source: utmSourceOf(p.channel), utm_medium: 'social', utm_campaign: p.campaign, utm_content: p.code })
