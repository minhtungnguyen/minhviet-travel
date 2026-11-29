import { z } from 'zod'

/**
 * Where a visitor came from, worked out from the landing URL and the
 * referrer. Pure functions only (no window, no storage) so the same rules
 * run in the browser, on the server and in tests.
 *
 * Like a shop assistant asking "how did you hear about us?" the moment a
 * customer walks in, and writing it on a card that stays with them for
 * 30 days: the first card is never rewritten (first touch), the latest
 * visit is (last touch).
 */

export const ATTRIBUTION_CHANNELS = ['google_search', 'google_maps', 'facebook', 'zalo', 'tiktok', 'direct', 'other'] as const
export type AttributionChannel = (typeof ATTRIBUTION_CHANNELS)[number]

/** Vietnamese label used in Telegram, email and Admin. */
export const CHANNEL_LABELS: Record<AttributionChannel, string> = {
  google_search: 'Google Search',
  google_maps: 'Google Maps',
  facebook: 'Facebook',
  zalo: 'Zalo',
  tiktok: 'TikTok',
  direct: 'Truy cập trực tiếp',
  other: 'Nguồn khác',
}

/** How long a touch is remembered. */
export const ATTRIBUTION_WINDOW_MS = 30 * 24 * 60 * 60 * 1000

const short = (max: number) => z.string().max(max).optional()

export const touchSchema = z.object({
  channel: z.enum(ATTRIBUTION_CHANNELS),
  /** utm_source, or the referrer host when there is no utm_source. */
  source: short(200),
  medium: short(200),
  campaign: short(200),
  content: short(200),
  term: short(200),
  /** Which click id was present (gclid, fbclid, ttclid, zarsrc...), not its value. */
  clickId: short(20),
  referrer: short(500),
  landingPath: short(500),
  /** ISO time of the touch. */
  at: z.string().max(40),
})
export type Touch = z.infer<typeof touchSchema>

export const attributionSchema = z.object({
  first: touchSchema,
  last: touchSchema,
})
export type Attribution = z.infer<typeof attributionSchema>

const CLICK_IDS: { param: string; channel: AttributionChannel }[] = [
  { param: 'gclid', channel: 'google_search' },
  { param: 'gbraid', channel: 'google_search' },
  { param: 'wbraid', channel: 'google_search' },
  { param: 'fbclid', channel: 'facebook' },
  { param: 'ttclid', channel: 'tiktok' },
  { param: 'zarsrc', channel: 'zalo' },
]

function channelFromUtm(source: string, medium: string): AttributionChannel {
  const s = source.toLowerCase()
  const m = medium.toLowerCase()
  if (/(^|[^a-z])(gmb|gbp|google_?maps|maps)([^a-z]|$)/.test(s) || (s.includes('google') && /(maps|gmb|gbp|business|local)/.test(m))) {
    return 'google_maps'
  }
  if (s.includes('google')) return 'google_search'
  if (/(facebook|^fb$|^fb[_-]|instagram|^ig$|meta|messenger)/.test(s)) return 'facebook'
  if (s.includes('zalo')) return 'zalo'
  if (s.includes('tiktok')) return 'tiktok'
  return 'other'
}

function hostOf(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, '')
  } catch {
    return null
  }
}

function channelFromReferrer(referrer: string): AttributionChannel {
  let url: URL
  try {
    url = new URL(referrer)
  } catch {
    return 'other'
  }
  const host = url.hostname.toLowerCase().replace(/^www\./, '')
  if (host.startsWith('maps.google.') || host === 'maps.app.goo.gl' || (/^google\.[a-z.]+$/.test(host) && url.pathname.startsWith('/maps'))) {
    return 'google_maps'
  }
  if (/^(.+\.)?google\.[a-z.]+$/.test(host)) return 'google_search'
  if (/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com|instagram\.com)$/.test(host)) return 'facebook'
  if (/(^|\.)(zalo\.me|zaloapp\.com|zalo\.vn)$/.test(host)) return 'zalo'
  if (/(^|\.)tiktok\.com$/.test(host)) return 'tiktok'
  return 'other'
}

const clip = (value: string | null | undefined, max: number) => (value ? value.slice(0, max) : undefined)

/**
 * Classifies one page load. Returns null for an internal navigation
 * (referrer is this same site and the URL carries no campaign tags), so
 * moving between pages never overwrites how the visitor arrived.
 */
export function classifyTouch(input: { url: string; referrer?: string | null; now?: Date }): Touch | null {
  let url: URL
  try {
    url = new URL(input.url)
  } catch {
    return null
  }
  const params = url.searchParams
  const utmSource = params.get('utm_source') ?? ''
  const utmMedium = params.get('utm_medium') ?? ''
  const clickId = CLICK_IDS.find((c) => params.has(c.param))
  const referrer = input.referrer?.trim() || ''
  const referrerHost = referrer ? hostOf(referrer) : null
  const ownHost = url.hostname.toLowerCase().replace(/^www\./, '')
  const isInternal = referrerHost !== null && referrerHost === ownHost

  if (!utmSource && !clickId && isInternal) return null

  let channel: AttributionChannel
  if (utmSource) channel = channelFromUtm(utmSource, utmMedium)
  else if (clickId) channel = clickId.channel
  else if (referrer && !isInternal) channel = channelFromReferrer(referrer)
  else channel = 'direct'

  // Google Ads clicks land with gclid and no utm_medium: say so.
  const medium = utmMedium || (clickId?.param === 'gclid' || clickId?.param === 'gbraid' || clickId?.param === 'wbraid' ? 'cpc' : undefined)

  return {
    channel,
    source: clip(utmSource || referrerHost || undefined, 200),
    medium: clip(medium, 200),
    campaign: clip(params.get('utm_campaign'), 200),
    content: clip(params.get('utm_content'), 200),
    term: clip(params.get('utm_term'), 200),
    clickId: clickId?.param,
    referrer: clip(isInternal ? undefined : referrer || undefined, 500),
    landingPath: clip(url.pathname + url.search, 500),
    at: (input.now ?? new Date()).toISOString(),
  }
}

const isFresh = (touch: Touch, now: Date) => now.getTime() - new Date(touch.at).getTime() < ATTRIBUTION_WINDOW_MS

/**
 * Folds a new touch into what was stored.
 * - first touch: kept for 30 days, then the next touch replaces it.
 * - last touch: the newest touch, except that a "direct" visit (typed
 *   URL, bookmark) does not hide a real channel seen in the last 30 days.
 */
export function mergeAttribution(stored: Attribution | null, touch: Touch | null, now = new Date()): Attribution | null {
  const current = stored && isFresh(stored.last, now) ? stored : null
  if (!touch) return current
  if (!current) return { first: touch, last: touch }
  const first = isFresh(current.first, now) ? current.first : touch
  const last = touch.channel === 'direct' && current.last.channel !== 'direct' ? current.last : touch
  return { first, last }
}

/** Parses untrusted JSON (localStorage, a form field). Never throws. */
export function parseAttribution(raw: unknown): Attribution | null {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > 4000) return null
  try {
    const result = attributionSchema.safeParse(JSON.parse(raw))
    return result.success ? result.data : null
  } catch {
    return null
  }
}

export function channelLabel(channel: AttributionChannel | null | undefined): string {
  return channel ? CHANNEL_LABELS[channel] : CHANNEL_LABELS.direct
}
