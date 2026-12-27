import 'server-only'
import { cache } from 'react'
import { unstable_cache } from 'next/cache'
import { PROCESS_START, PUBLIC_DATA_SECONDS } from '@/shared/cache/public-data'
import { createClient } from '@supabase/supabase-js'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { PARTNER_SEED, PUBLIC_PARTNER_COLUMNS, rowToPartner, type Partner, type PartnerRow } from '@/lib/partners/partners'

export const PARTNERS_CACHE_TAG = 'partners'

const loadPartners = unstable_cache(
  async (): Promise<Partner[] | null> => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    if (!url || !anonKey) return null
    const client = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } })
    const { data, error } = await client
      .from('partners')
      .select(PUBLIC_PARTNER_COLUMNS)
      .eq('website_id', cmsWebsiteId())
      .order('position')
      .limit(300)
    if (error) throw new Error(error.message)
    return ((data ?? []) as unknown as PartnerRow[]).map(rowToPartner)
  },
  ['partners-live', PROCESS_START],
  { tags: [PARTNERS_CACHE_TAG], revalidate: PUBLIC_DATA_SECONDS },
)

/**
 * Active partners from Admin → Đối tác. Falls back to the starting list in
 * code while the table is missing or empty, so the strip never disappears.
 * Never throws.
 */
export const getPartners = cache(async (): Promise<Partner[]> => {
  try {
    const rows = await loadPartners()
    return rows && rows.length > 0 ? rows : PARTNER_SEED
  } catch (error) {
    console.error('[partners] Không đọc được danh sách đối tác, dùng danh sách mặc định.', error)
    return PARTNER_SEED
  }
})
