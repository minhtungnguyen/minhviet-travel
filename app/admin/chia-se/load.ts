import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { isShareChannel, isShareContentType, isShareStatus, type ShareChannel, type ShareContentType, type ShareStatus } from '@/lib/share-kit/share-kit'

export type ShareKitPost = {
  id: string
  contentType: ShareContentType
  contentRef: string
  contentTitle: string
  contentPath: string
  channel: ShareChannel
  caption: string
  hashtags: string[]
  utmCampaign: string
  shareUrl: string
  imageUrl: string
  status: ShareStatus
  reviewNote: string
  sharedPostUrl: string
  createdBy: string
  createdAt: string
  updatedAt: string
  reviewedBy: string
  reviewedAt: string
  sharedBy: string
  sharedAt: string
  /** Giờ hẹn đăng tay (migration 0056); '' when not set or not applied. */
  scheduledAt: string
  /** Mã bài (migration 0075); '' before it is applied. */
  postCode: string
}

export const SHARE_KIT_COLUMNS =
  'id, content_type, content_ref, content_title, content_path, channel, caption, hashtags, utm_campaign, share_url, image_url, status, review_note, shared_post_url, created_by, created_at, updated_at, reviewed_by, reviewed_at, shared_by, shared_at'

/** Session client: RLS (policies/0025) + the status trigger (migration 0040) are the gate. */
export async function shareKitClient(): Promise<SupabaseClient> {
  return (await getServerSupabaseClient()) as unknown as SupabaseClient
}

const s = (v: unknown) => (typeof v === 'string' ? v : '')

export function rowToPost(r: Record<string, unknown>): ShareKitPost | null {
  if (!isShareChannel(r.channel) || !isShareContentType(r.content_type) || !isShareStatus(r.status)) return null
  return {
    id: s(r.id),
    contentType: r.content_type,
    contentRef: s(r.content_ref),
    contentTitle: s(r.content_title),
    contentPath: s(r.content_path),
    channel: r.channel,
    caption: s(r.caption),
    hashtags: Array.isArray(r.hashtags) ? r.hashtags.filter((h): h is string => typeof h === 'string') : [],
    utmCampaign: s(r.utm_campaign),
    shareUrl: s(r.share_url),
    imageUrl: s(r.image_url),
    status: r.status,
    reviewNote: s(r.review_note),
    sharedPostUrl: s(r.shared_post_url),
    createdBy: s(r.created_by),
    createdAt: s(r.created_at),
    updatedAt: s(r.updated_at),
    reviewedBy: s(r.reviewed_by),
    reviewedAt: s(r.reviewed_at),
    sharedBy: s(r.shared_by),
    sharedAt: s(r.shared_at),
    scheduledAt: s(r.scheduled_at),
    postCode: s(r.post_code),
  }
}

/** `ready: false` = migration 0040 is not applied yet (table missing): the page explains instead of failing. */
export async function listShareKitPosts(): Promise<{ ready: boolean; scheduleReady: boolean; posts: ShareKitPost[] }> {
  const client = await shareKitClient()
  const query = (cols: string) => client.from('share_kit_posts').select(cols).eq('website_id', cmsWebsiteId()).order('updated_at', { ascending: false }).limit(500)
  // scheduled_at comes with migration 0056: without it the page works as before, minus "Giờ hẹn đăng".
  let scheduleReady = true
  let { data, error } = await query(`${SHARE_KIT_COLUMNS}, scheduled_at, post_code`)
  // post_code comes with migration 0075: without it posts simply show no code.
  if (error && /post_code/.test(error.message)) ({ data, error } = await query(`${SHARE_KIT_COLUMNS}, scheduled_at`))
  if (error && (error.code === '42703' || error.code === 'PGRST204' || /scheduled_at/.test(error.message))) {
    scheduleReady = false
    ;({ data, error } = await query(SHARE_KIT_COLUMNS))
  }
  if (error) {
    if (error.code === '42P01' || error.code === 'PGRST205' || /share_kit_posts/.test(error.message)) return { ready: false, scheduleReady: false, posts: [] }
    throw new Error(error.message)
  }
  return { ready: true, scheduleReady, posts: ((data ?? []) as unknown as Record<string, unknown>[]).map(rowToPost).filter((p): p is ShareKitPost => p !== null) }
}

/** Display names for "Người tạo / người duyệt"; empty when the viewer may not read profiles. */
export async function listStaffNames(ids: string[]): Promise<Record<string, string>> {
  const unique = [...new Set(ids.filter(Boolean))]
  if (unique.length === 0) return {}
  const client = await shareKitClient()
  const { data, error } = await client.from('user_profiles').select('id, display_name').in('id', unique)
  if (error || !Array.isArray(data)) return {}
  return Object.fromEntries((data as { id: string; display_name: string | null }[]).map((r) => [r.id, r.display_name || 'Nhân viên']))
}
