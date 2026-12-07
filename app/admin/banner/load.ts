import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import type { PromoPlacement } from '@/lib/promo/promo-banners'

export type AdminBanner = {
  id: string
  placement: PromoPlacement
  name: string
  imageDesktop: string
  imageMobile: string | null
  alt: string
  linkUrl: string
  openInNewTab: boolean
  isSponsored: boolean
  sponsorName: string | null
  badgeLabel: string | null
  utmSource: string | null
  utmMedium: string | null
  utmCampaign: string | null
  targetPaths: string[]
  startsAt: string | null
  endsAt: string | null
  position: number
  isActive: boolean
  viewCount: number
  clickCount: number
  updatedAt: string
}

type Row = Record<string, unknown>

const toAdminBanner = (r: Row): AdminBanner => ({
  id: String(r.id),
  placement: r.placement as PromoPlacement,
  name: String(r.name ?? ''),
  imageDesktop: String(r.image_desktop ?? ''),
  imageMobile: (r.image_mobile as string | null) || null,
  alt: String(r.alt ?? ''),
  linkUrl: String(r.link_url ?? ''),
  openInNewTab: Boolean(r.open_in_new_tab),
  isSponsored: Boolean(r.is_sponsored),
  sponsorName: (r.sponsor_name as string | null) || null,
  badgeLabel: (r.badge_label as string | null) || null,
  utmSource: (r.utm_source as string | null) || null,
  utmMedium: (r.utm_medium as string | null) || null,
  utmCampaign: (r.utm_campaign as string | null) || null,
  targetPaths: (r.target_paths as string[] | null) ?? [],
  startsAt: (r.starts_at as string | null) ?? null,
  endsAt: (r.ends_at as string | null) ?? null,
  position: Number(r.position ?? 0),
  isActive: Boolean(r.is_active),
  viewCount: Number(r.view_count ?? 0),
  clickCount: Number(r.click_count ?? 0),
  updatedAt: String(r.updated_at ?? ''),
})

/** Session client (RLS: cms.banner.read / cms.banner.manage), untyped until database.types is regenerated. */
export async function bannerClient(): Promise<SupabaseClient> {
  return (await getServerSupabaseClient()) as unknown as SupabaseClient
}

export async function listAdminBanners(): Promise<AdminBanner[]> {
  const client = await bannerClient()
  const { data, error } = await client
    .from('promo_banners')
    .select('*')
    .eq('website_id', cmsWebsiteId())
    .is('deleted_at', null)
    .order('placement')
    .order('position')
    .order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  return (data ?? []).map(toAdminBanner)
}

export async function getAdminBanner(id: string): Promise<AdminBanner | null> {
  const client = await bannerClient()
  const { data, error } = await client.from('promo_banners').select('*').eq('id', id).is('deleted_at', null).maybeSingle()
  if (error) throw new Error(error.message)
  return data ? toAdminBanner(data) : null
}

/** True when the error means "promo_banners is not on this database yet". */
export function isMissingTable(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  return /does not exist|schema cache|relation .*promo_banners/i.test(message)
}
