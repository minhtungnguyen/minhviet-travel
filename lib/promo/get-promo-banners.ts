import 'server-only'
import { cache } from 'react'
import { unstable_cache } from 'next/cache'
import { createClient } from '@supabase/supabase-js'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import {
  PUBLIC_BANNER_COLUMNS,
  rowToBanner,
  selectBanners,
  type PromoBanner,
  type PromoBannerRow,
  type PromoPlacement,
} from '@/lib/promo/promo-banners'
import { PREVIEW_SAMPLE_BANNERS, shouldUsePreviewSamples } from '@/lib/promo/preview-samples'

export const PROMO_BANNERS_CACHE_TAG = 'promo-banners'

/**
 * Every live banner of the site in one cached query (anon client, RLS only
 * returns switched-on banners inside their dates). Admin saves expire the
 * tag; the 5-minute revalidate catches banners whose start/end time passes.
 */
const loadLiveBanners = unstable_cache(
  async (): Promise<PromoBanner[]> => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    if (!url || !anonKey) return []
    const client = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } })
    const { data, error } = await client
      .from('promo_banners')
      .select(PUBLIC_BANNER_COLUMNS)
      .eq('website_id', cmsWebsiteId())
      .order('position')
      .limit(200)
    if (error) throw new Error(error.message)
    return ((data ?? []) as unknown as PromoBannerRow[]).map(rowToBanner)
  },
  ['promo-banners-live'],
  { tags: [PROMO_BANNERS_CACHE_TAG], revalidate: 300 },
)

/** Never throws: a failure (or the table not existing yet) means no banners, never a broken page. */
export const getLiveBanners = cache(async (): Promise<PromoBanner[]> => {
  if (shouldUsePreviewSamples()) return PREVIEW_SAMPLE_BANNERS
  try {
    return await loadLiveBanners()
  } catch (error) {
    console.error('[promo] Không đọc được banner quảng cáo, ẩn các vị trí banner.', error)
    return []
  }
})

export async function getBannersFor(placement: PromoPlacement, path?: string): Promise<PromoBanner[]> {
  return selectBanners(await getLiveBanners(), placement, path)
}

/** Site-wide placements handed to the client (filtered by the current path there). */
export async function getSitewideBanners(): Promise<PromoBanner[]> {
  const all = await getLiveBanners()
  return all.filter((b) => b.placement === 'ABOVE_FOOTER' || b.placement === 'POPUP')
}
