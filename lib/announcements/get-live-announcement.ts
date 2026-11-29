import 'server-only'
import { cache } from 'react'
import { unstable_cache } from 'next/cache'
import { createClient } from '@supabase/supabase-js'
import { cmsWebsiteId } from '@/lib/cms/page-content'

export const ANNOUNCEMENTS_CACHE_TAG = 'announcements'

/** What the site pop-up needs. `version` changes on every edit, so a visitor who closed it sees an edited one again. */
export type LiveAnnouncement = {
  id: string
  version: string
  title: string
  paragraphs: string[]
  linkHref: string | null
  ctaLabel: string
  showContacts: boolean
}

type Row = {
  id: string
  title: string | null
  message: string
  link_href: string | null
  cta_label: string | null
  show_contacts: boolean | null
  updated_at: string | null
}

export function toLiveAnnouncement(row: Row): LiveAnnouncement {
  return {
    id: row.id,
    version: `${row.id}:${row.updated_at ?? ''}`,
    title: row.title?.trim() || 'Thông báo',
    paragraphs: row.message
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean),
    linkHref: row.link_href?.trim() || null,
    ctaLabel: row.cta_label?.trim() || (row.link_href ? 'Xem chi tiết' : 'Tiếp tục vào website'),
    showContacts: row.show_contacts ?? true,
  }
}

/**
 * The newest live announcement (RLS: ACTIVE and inside its dates). Cached,
 * expired by Admin saves; the 5-minute revalidate catches start/end times.
 */
const load = unstable_cache(
  async (): Promise<LiveAnnouncement | null> => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    if (!url || !anonKey) return null
    const client = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } })
    const { data, error } = await client
      .from('announcements')
      .select('*')
      .eq('website_id', cmsWebsiteId())
      .order('updated_at', { ascending: false })
      .limit(1)
    if (error) throw new Error(error.message)
    const row = (data ?? [])[0] as Row | undefined
    return row ? toLiveAnnouncement(row) : null
  },
  ['live-announcement'],
  { tags: [ANNOUNCEMENTS_CACHE_TAG], revalidate: 300 },
)

/** Never throws: on any failure the site simply shows no pop-up. */
export const getLiveAnnouncement = cache(async (): Promise<LiveAnnouncement | null> => {
  try {
    return await load()
  } catch (error) {
    console.error('[announcement] Không đọc được popup thông báo, ẩn popup.', error)
    return null
  }
})
