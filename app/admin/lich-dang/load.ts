import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { articleKind, type CalendarEvent } from '@/lib/marketing/calendar'
import { CHANNEL_SPECS, isShareChannel } from '@/lib/share-kit/share-kit'

export type WaitingItem = { id: string; title: string; note: string; href: string; since: string }

export type CalendarData = {
  events: CalendarEvent[]
  /** Articles approved but not yet published (no date yet). */
  webWaiting: WaitingItem[]
  /** Share Kit posts approved, waiting for staff to post by hand. */
  socialWaiting: WaitingItem[]
  shareKitReady: boolean
}

/**
 * Reads with the staff member's own session: RLS decides which articles and
 * social posts they may see. Read-only; nothing here changes a row.
 */
export async function loadCalendar(range: { from: string; to: string }, now: Date, opts: { articles: boolean; social: boolean }): Promise<CalendarData> {
  const db = (await getServerSupabaseClient()) as unknown as SupabaseClient
  const websiteId = cmsWebsiteId()
  const events: CalendarEvent[] = []
  const webWaiting: WaitingItem[] = []
  const socialWaiting: WaitingItem[] = []
  let shareKitReady = true

  if (opts.articles) {
    const { data, error } = await db
      .from('content_articles')
      .select('id, title, published_at')
      .eq('website_id', websiteId)
      .eq('status', 'PUBLISHED')
      .is('deleted_at', null)
      .gte('published_at', range.from)
      .lt('published_at', range.to)
      .order('published_at', { ascending: true })
      .limit(500)
    if (error) throw new Error(error.message)
    for (const r of (data ?? []) as { id: string; title: string; published_at: string }[]) {
      events.push({ id: `a-${r.id}`, kind: articleKind(r.published_at, now), title: r.title, at: r.published_at, href: `/admin/tin-tuc/${r.id}` })
    }
    const { data: approved } = await db
      .from('content_articles')
      .select('id, title, updated_at')
      .eq('website_id', websiteId)
      .eq('status', 'APPROVED')
      .is('deleted_at', null)
      .order('updated_at', { ascending: true })
      .limit(50)
    for (const r of (approved ?? []) as { id: string; title: string; updated_at: string }[]) {
      webWaiting.push({ id: r.id, title: r.title, note: 'Đã duyệt, chưa đặt ngày đăng', href: `/admin/tin-tuc/${r.id}`, since: r.updated_at })
    }
  }

  if (opts.social) {
    const { data, error } = await db
      .from('share_kit_posts')
      .select('id, channel, content_title, status, shared_at, reviewed_at, updated_at')
      .eq('website_id', websiteId)
      .in('status', ['approved', 'shared'])
      .order('updated_at', { ascending: false })
      .limit(500)
    if (error) {
      if (error.code === '42P01' || error.code === 'PGRST205' || /share_kit_posts/.test(error.message)) shareKitReady = false
      else throw new Error(error.message)
    }
    for (const r of (data ?? []) as { id: string; channel: string; content_title: string; status: string; shared_at: string | null; reviewed_at: string | null; updated_at: string }[]) {
      const channel = isShareChannel(r.channel) ? CHANNEL_SPECS[r.channel].label : r.channel
      if (r.status === 'shared' && r.shared_at && r.shared_at >= range.from && r.shared_at < range.to) {
        events.push({ id: `s-${r.id}`, kind: 'social_shared', title: r.content_title, channel, at: r.shared_at, href: '/admin/chia-se?tab=da-dang' })
      }
      if (r.status === 'approved') {
        socialWaiting.push({ id: r.id, title: r.content_title, note: channel, href: '/admin/chia-se?tab=cho-dang', since: r.reviewed_at ?? r.updated_at })
      }
    }
    socialWaiting.sort((a, b) => a.since.localeCompare(b.since))
  }

  return { events, webWaiting, socialWaiting, shareKitReady }
}
