/**
 * Google tracking ids for the public site, from Admin → Settings →
 * Analytics (setting keys below; read with the anon client by
 * lib/site-info/get-site-info.ts). Pure module so it can be unit-tested
 * and imported from client components.
 *
 * Priority (unchanged from the earlier design): when a GTM container id is
 * set, ONLY the container is loaded and GA4 runs as a tag inside it; the
 * GA4 measurement id is then used only to switch GA4 off on private pages.
 * The direct gtag.js snippet is loaded only when no container is set, so
 * GA4 is never installed twice (no double-counted page views).
 */

export const TRACKING_SETTING_KEYS = {
  gtmContainerId: 'analytics.gtm_container_id',
  ga4MeasurementId: 'analytics.ga4_measurement_id',
} as const

export const TRACKING_SETTING_KEY_LIST: string[] = Object.values(TRACKING_SETTING_KEYS)

/** Ids are interpolated into an inline script, so only the documented shapes pass. */
const GTM_ID = /^GTM-[A-Z0-9]{4,12}$/
const GA4_ID = /^G-[A-Z0-9]{4,16}$/

export type TrackingConfig =
  | { mode: 'gtm'; gtmId: string; ga4Id: string | null }
  | { mode: 'ga4'; gtmId: null; ga4Id: string }
  | { mode: 'none'; gtmId: null; ga4Id: null }

export const TRACKING_NONE: TrackingConfig = { mode: 'none', gtmId: null, ga4Id: null }

function normalize(raw: unknown, pattern: RegExp): string | null {
  if (typeof raw !== 'string') return null
  const v = raw.trim().toUpperCase()
  return pattern.test(v) ? v : null
}

/** Setting values (key → JSON value) → what the page should load. Invalid ids count as empty. */
export function resolveTracking(values: Record<string, unknown> | null): TrackingConfig {
  if (!values) return TRACKING_NONE
  const gtmId = normalize(values[TRACKING_SETTING_KEYS.gtmContainerId], GTM_ID)
  const ga4Id = normalize(values[TRACKING_SETTING_KEYS.ga4MeasurementId], GA4_ID)
  if (gtmId) return { mode: 'gtm', gtmId, ga4Id }
  if (ga4Id) return { mode: 'ga4', gtmId: null, ga4Id }
  return TRACKING_NONE
}

/**
 * Pages that must never reach Google Analytics: the admin (page titles and
 * URLs can carry customer names, lead ids) and auth callbacks / password
 * reset links (one-time codes in the URL).
 */
const UNTRACKED_PREFIXES = ['/admin', '/auth', '/reset-password']

export function isTrackedPath(pathname: string | null | undefined): boolean {
  if (!pathname) return true
  return !UNTRACKED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))
}

/** Inline GTM bootstrap (Google's standard snippet, `dataLayer` name). */
export function gtmBootstrap(gtmId: string): string {
  return `window.__mvGtm=true;(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtmId}');`
}

/** Inline GA4 bootstrap, used only when no GTM container is set. */
export function ga4Bootstrap(ga4Id: string): string {
  return `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${ga4Id}');`
}
