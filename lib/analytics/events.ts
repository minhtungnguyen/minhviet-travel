/**
 * GA4 events for the public site, sent through GTM's `dataLayer`.
 *
 * Like a turnstile counter at a shop door: it counts that someone walked
 * in and which door they used, never their name or phone number. Every
 * event goes through `sanitizeEventParams`, which keeps only the
 * parameters listed for that event and drops any value that looks like an
 * email address or a phone number, so a bug in a caller cannot leak a
 * visitor's contact details to Google.
 *
 * Event names follow GA4's recommended names where one exists
 * (generate_lead, share, view_item, search, sign_up style); the GTM side
 * (one GA4 Event tag for all of them) is described in
 * docs/analytics/ga4-gtm-events.md.
 */

import { isTrackedPath } from '@/lib/analytics/tracking'
import { analyticsAllowed } from '@/lib/consent/consent'

export const GA4_EVENTS = [
  'generate_lead',
  'click_phone',
  'click_zalo',
  'click_messenger',
  'click_map',
  'share',
  'comment_submit',
  'newsletter_signup',
  'view_item',
  'search',
  'compare_tours',
] as const
export type Ga4EventName = (typeof GA4_EVENTS)[number]

/** Parameters each event may carry. Anything else is dropped. */
const ALLOWED_PARAMS: Record<Ga4EventName, readonly string[]> = {
  generate_lead: ['form_id', 'lead_intent', 'service_interest', 'lead_source', 'lead_campaign', 'page_path'],
  click_phone: ['link_location', 'page_path'],
  click_zalo: ['link_location', 'page_path'],
  click_messenger: ['link_location', 'page_path'],
  click_map: ['link_location', 'page_path'],
  share: ['method', 'content_type', 'item_id', 'page_path'],
  comment_submit: ['content_type', 'item_id', 'comment_kind', 'page_path'],
  newsletter_signup: ['form_id', 'page_path'],
  view_item: ['content_type', 'item_id', 'item_name', 'item_category', 'page_path'],
  search: ['search_term', 'search_area', 'page_path'],
  /** Bước D1: compare_action = view_table | pick | open_page | ask_advice; item_id = slugs joined by ",". */
  compare_tours: ['compare_action', 'item_count', 'item_id', 'content_type', 'page_path'],
}

/** Every parameter name any event uses (also the Data Layer Variables to create in GTM). */
export const ALL_PARAM_KEYS: string[] = [...new Set(Object.values(ALLOWED_PARAMS).flat())]

const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/
/** 9+ digits once spaces, dots, dashes and brackets are removed (VN mobiles, landlines, +84...). */
const PHONE_DIGITS = /\d{9,}/

/** True when a value could be someone's email or phone number. */
export function looksLikeContact(value: string): boolean {
  if (EMAIL.test(value)) return true
  return PHONE_DIGITS.test(value.replace(/[\s().+-]/g, ''))
}

type ParamValue = string | number | boolean
export type EventParams = Record<string, ParamValue | null | undefined>

/** Whitelist + PII guard. Strings are trimmed and cut to GA4's 100-character limit. */
export function sanitizeEventParams(name: Ga4EventName, params: EventParams = {}): Record<string, ParamValue> {
  const out: Record<string, ParamValue> = {}
  for (const key of ALLOWED_PARAMS[name]) {
    const raw = params[key]
    if (raw === null || raw === undefined) continue
    if (typeof raw === 'string') {
      const value = raw.trim().slice(0, 100)
      if (!value || looksLikeContact(value)) continue
      out[key] = value
    } else if (typeof raw === 'number' ? Number.isFinite(raw) : typeof raw === 'boolean') {
      out[key] = raw
    }
  }
  return out
}

export type DataLayerEntry = { event: Ga4EventName } & Record<string, unknown>

/**
 * The object pushed to `dataLayer`. `view_item` also carries GA4's
 * `ecommerce.items` so the GA4 tag (with "Send Ecommerce data" on) fills
 * the Items reports; it is preceded by `{ ecommerce: null }` as Google
 * recommends, so items of one page never leak into the next event.
 */
export function buildDataLayerEntries(name: Ga4EventName, params: EventParams = {}): Record<string, unknown>[] {
  const clean = sanitizeEventParams(name, params)
  // GTM keeps every pushed key until it is overwritten, so a `link_location`
  // from a Zalo click would otherwise ride along on a later `share`. Every
  // known key is reset first; only this event's own values are then set.
  const reset = Object.fromEntries(ALL_PARAM_KEYS.map((key) => [key, undefined]))
  if (name !== 'view_item') return [{ event: name, ...reset, ...clean }]
  const item: Record<string, ParamValue> = {}
  if (clean.item_id !== undefined) item.item_id = clean.item_id
  if (clean.item_name !== undefined) item.item_name = clean.item_name
  if (clean.item_category !== undefined) item.item_category = clean.item_category
  return [{ ecommerce: null }, { event: name, ...reset, ...clean, ecommerce: { items: [item] } }]
}

/** Parameters for `gtag('event', name, …)` when GA4 runs without GTM (`items` at top level). */
export function buildGtagParams(name: Ga4EventName, params: EventParams = {}): Record<string, unknown> {
  const entries = buildDataLayerEntries(name, params)
  const last = { ...(entries[entries.length - 1] as DataLayerEntry & { ecommerce?: { items: unknown[] } }) }
  const items = last.ecommerce?.items
  delete (last as Partial<typeof last>).event
  delete last.ecommerce
  const rest = Object.fromEntries(Object.entries(last).filter(([, v]) => v !== undefined))
  return items ? { ...rest, items } : rest
}

type TagWindow = Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void; __mvGtm?: boolean }

/**
 * Sends one event. Browser only; never throws.
 * - GTM on the page (normal case): push to `dataLayer`, GTM's GA4 tag sends it.
 * - Only gtag.js (no container set in Admin): call `gtag('event', …)`.
 * - Neither: still pushed to `dataLayer`, harmless.
 * - Visitor has not allowed analytics (consent bar): nothing is sent.
 */
export function trackEvent(name: Ga4EventName, params: EventParams = {}): void {
  if (typeof window === 'undefined') return
  try {
    if (!isTrackedPath(window.location.pathname)) return // same private-page rule as the tag loader
    if (!analyticsAllowed()) return // visitor has not pressed "Đồng ý" on the consent bar
    const w = window as TagWindow
    const withPath = { page_path: window.location.pathname, ...params }
    if (!w.__mvGtm && typeof w.gtag === 'function') {
      w.gtag('event', name, buildGtagParams(name, withPath))
      return
    }
    w.dataLayer = w.dataLayer || []
    for (const entry of buildDataLayerEntries(name, withPath)) w.dataLayer.push(entry)
  } catch {
    // Analytics must never break the page.
  }
}

/** Contact-button channel (lib/attribution/contact-click.ts) → GA4 event name. */
export function contactClickEventName(channel: string): Ga4EventName | null {
  switch (channel) {
    case 'phone':
      return 'click_phone'
    case 'zalo':
      return 'click_zalo'
    case 'messenger':
      return 'click_messenger'
    case 'map':
      return 'click_map'
    default:
      return null
  }
}

/** Detail-page prefix → GA4 content_type. Shared by `share`, `comment_submit` and `view_item`. */
const CONTENT_TYPES: { prefix: string; type: string }[] = [
  { prefix: '/tin-tuc/', type: 'article' },
  { prefix: '/tour-ghep-quoc-te/', type: 'group_tour_international' },
  { prefix: '/tour-ghep-trong-nuoc/', type: 'group_tour_domestic' },
  { prefix: '/tour/', type: 'tour' },
  { prefix: '/uu-dai/', type: 'deal' },
  { prefix: '/cruises/', type: 'cruise' },
  { prefix: '/hotels/', type: 'hotel' },
  { prefix: '/combo/co-lich/', type: 'combo' },
  { prefix: '/combo/', type: 'combo' },
  { prefix: '/ve-vui-choi/', type: 'attraction' },
]

/** `{ content_type, item_id }` for a detail page URL or path (item_id = slug); `page` otherwise. */
export function contentRefFromUrl(urlOrPath: string): { content_type: string; item_id?: string } {
  let path = urlOrPath
  try {
    path = new URL(urlOrPath, 'https://x.invalid').pathname
  } catch {
    // keep as given
  }
  for (const { prefix, type } of CONTENT_TYPES) {
    if (path.startsWith(prefix)) {
      const slug = decodeURIComponent(path.slice(prefix.length).split('/')[0] ?? '')
      return slug ? { content_type: type, item_id: slug } : { content_type: type }
    }
  }
  return { content_type: 'page' }
}
