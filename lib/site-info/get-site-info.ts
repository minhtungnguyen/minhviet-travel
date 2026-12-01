import 'server-only'
import { cache } from 'react'
import { unstable_cache } from 'next/cache'
import { createClient } from '@supabase/supabase-js'
import QRCode from 'qrcode'
import type { Database } from '@/shared/supabase/database.types'
import { SITE_INFO_FALLBACK, SITE_INFO_SETTING_KEYS, buildSiteInfo, type SiteInfo } from '@/lib/site-info/site-info'
import { TRACKING_NONE, TRACKING_SETTING_KEY_LIST, resolveTracking, type TrackingConfig } from '@/lib/analytics/tracking'

/** Tag to expire after an Admin → Cài đặt save. */
export const SITE_INFO_CACHE_TAG = 'site-info'
/** Safety net: even without a tag revalidation, a change shows within 5 minutes. */
const SITE_INFO_REVALIDATE_SECONDS = 300

/** "Minh Việt Travel" organization in database/seeds/0002_organization.sql. */
const SEED_ORGANIZATION_ID = '00000000-0000-4000-8000-000000000001'

/**
 * Every PUBLIC key the site reads: company facts plus the Google tracking
 * ids (Admin → Settings → Analytics). An Admin save of any of them expires
 * SITE_INFO_CACHE_TAG (app/api/v1/settings/[namespace]/[key]/route.ts).
 */
export const PUBLIC_SITE_SETTING_KEYS: string[] = [...SITE_INFO_SETTING_KEYS, ...TRACKING_SETTING_KEY_LIST]

/**
 * PUBLIC settings for the site's organization, resolved ORGANIZATION >
 * GLOBAL > definition default. Cookie-less anon client so pages stay
 * statically renderable; RLS only lets anon see PUBLIC definitions
 * (database/policies/0014_public_site_settings_read.sql).
 *
 * Returns null when Supabase env vars are missing (local build). Throws
 * on a query error so a transient failure is never cached.
 */
const loadPublicSettingValues = unstable_cache(
  async (): Promise<Record<string, unknown> | null> => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    if (!url || !anonKey) return null

    const client = createClient<Database>(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const organizationId = process.env.DEFAULT_ORGANIZATION_ID || SEED_ORGANIZATION_ID

    const defs = await client
      .from('setting_definitions')
      .select('id, key, default_value')
      .in('key', PUBLIC_SITE_SETTING_KEYS)
      .eq('visibility', 'PUBLIC')
    if (defs.error) throw defs.error
    if (!defs.data || defs.data.length === 0) return {}

    const vals = await client
      .from('setting_values')
      .select('setting_definition_id, scope_level, scope_resource_id, value')
      .in('setting_definition_id', defs.data.map((d) => d.id))
      .in('scope_level', ['GLOBAL', 'ORGANIZATION'])
    if (vals.error) throw vals.error

    const result: Record<string, unknown> = {}
    for (const def of defs.data) {
      const rows = (vals.data ?? []).filter((v) => v.setting_definition_id === def.id)
      const org = rows.find((r) => r.scope_level === 'ORGANIZATION' && r.scope_resource_id === organizationId)
      const global = rows.find((r) => r.scope_level === 'GLOBAL')
      result[def.key] = org ? org.value : global ? global.value : def.default_value
    }
    return result
  },
  ['site-info-public-settings', 'v2-tracking'],
  { tags: [SITE_INFO_CACHE_TAG], revalidate: SITE_INFO_REVALIDATE_SECONDS },
)

/** QR image for a link, as an SVG data URI (same navy-on-white look as /public/qr). */
async function qrDataUri(href: string): Promise<string> {
  const svg = await QRCode.toString(href, {
    type: 'svg',
    margin: 1,
    errorCorrectionLevel: 'M',
    color: { dark: '#071D3A', light: '#FFFFFF' },
  })
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
}

/**
 * Company facts for the current render: Admin → Cài đặt layered over
 * `SITE_INFO_FALLBACK`. Never throws: any failure gives the fallback,
 * so the header and footer can never go blank.
 */
export const getSiteInfo = cache(async (): Promise<SiteInfo> => {
  let values: Record<string, unknown> | null = null
  try {
    values = await loadPublicSettingValues()
  } catch (error) {
    console.error('[site-info] Không đọc được Cài đặt từ Admin, dùng thông tin mặc định.', error)
  }
  if (!values) return SITE_INFO_FALLBACK

  const { info, ignored } = buildSiteInfo(values)
  if (ignored.length > 0) {
    console.warn(`[site-info] Bỏ qua giá trị Cài đặt không hợp lệ: ${ignored.join(', ')}`)
  }

  // Links changed in Admin get a freshly generated QR; unchanged ones keep
  // the official printed QR file.
  const channels = await Promise.all(
    info.channels.map(async (c) => {
      if (c.qr) return c
      try {
        return { ...c, qr: await qrDataUri(c.href) }
      } catch {
        return c
      }
    }),
  )
  return { ...info, channels }
})

/**
 * Google Tag Manager / GA4 ids for the root layout. Same cached anon read
 * as the company facts, so it adds no query. Never throws: any failure
 * means no tracking script, never a broken page.
 */
export const getTrackingConfig = cache(async (): Promise<TrackingConfig> => {
  try {
    return resolveTracking(await loadPublicSettingValues())
  } catch (error) {
    console.error('[tracking] Không đọc được mã Google Tag Manager/GA4 từ Cài đặt.', error)
    return TRACKING_NONE
  }
})
