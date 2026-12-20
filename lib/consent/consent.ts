/**
 * Visitor's choice about analytics cookies, kept in their own browser
 * (localStorage, 12 months). Pure helpers, used by the consent bar, the
 * Google tag loader and trackEvent.
 *
 * Like a "Không làm phiền" sign on a hotel door: until the guest turns the
 * sign over, housekeeping (Google Analytics) does not come in.
 *
 * "Basic" Google Consent Mode: Google Tag Manager is not loaded at all
 * until the visitor presses "Đồng ý". Ads signals stay denied either way
 * (the site runs no ad tags).
 */

export type ConsentStatus = 'granted' | 'denied'
export type ConsentChoice = { status: ConsentStatus; at: string; v: 1 }

export const CONSENT_STORAGE_KEY = 'mv_consent_v1'
/** Ask again after 12 months. */
export const CONSENT_MAX_AGE_MS = 365 * 24 * 3600_000
/** Fired on window when the choice changes. */
export const CONSENT_EVENT = 'mv-consent-change'

export function parseConsent(raw: string | null, now: Date): ConsentChoice | null {
  if (!raw) return null
  try {
    const v = JSON.parse(raw) as Partial<ConsentChoice>
    if (v?.v !== 1 || (v.status !== 'granted' && v.status !== 'denied') || typeof v.at !== 'string') return null
    const at = new Date(v.at).getTime()
    if (!Number.isFinite(at) || now.getTime() - at > CONSENT_MAX_AGE_MS) return null
    return { status: v.status, at: v.at, v: 1 }
  } catch {
    return null
  }
}

export const serializeConsent = (status: ConsentStatus, now: Date): string => JSON.stringify({ status, at: now.toISOString(), v: 1 } satisfies ConsentChoice)

/** Browser only. Null = not asked yet (or expired, or storage blocked). */
export function readConsent(): ConsentChoice | null {
  if (typeof window === 'undefined') return null
  try {
    return parseConsent(window.localStorage.getItem(CONSENT_STORAGE_KEY), new Date())
  } catch {
    return null
  }
}

export const analyticsAllowed = (): boolean => readConsent()?.status === 'granted'

/**
 * Google Consent Mode commands placed right before the tag bootstrap. GTM
 * is only injected after "Đồng ý", so analytics is granted here; ads stay denied.
 */
export function consentModeSnippet(): string {
  return "window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'granted'});"
}

/** Google Analytics cookie names to clear when a visitor withdraws consent. */
export function gaCookieNames(cookieHeader: string): string[] {
  return cookieHeader
    .split(';')
    .map((c) => c.split('=')[0]?.trim() ?? '')
    .filter((n) => n === '_ga' || n.startsWith('_ga_') || n === '_gid' || n === '_gat' || n.startsWith('_gat_'))
}
