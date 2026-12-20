'use client'

import Script from 'next/script'
import { usePathname } from 'next/navigation'
import { ga4Bootstrap, gtmBootstrap, isTrackedPath, type TrackingConfig } from '@/lib/analytics/tracking'
import { consentModeSnippet } from '@/lib/consent/consent'
import { useConsent } from '@/components/consent/consent-provider'

/**
 * Loads Google Tag Manager (or, only when no container is set, GA4's
 * gtag.js) once for the whole public site. It sits in the root layout,
 * which stays mounted across Next.js client-side navigation, and
 * next/script dedupes by `id`, so the container is requested once per
 * full page load; GA4 inside the container records later route changes
 * through its "browser history" page views.
 *
 * Nothing about the visitor is pushed to `dataLayer` here: no email,
 * phone or form content (lead tracking stays in our own database).
 *
 * Private pages (lib/analytics/tracking.ts isTrackedPath): the script is
 * not added there, and if it was already loaded earlier in the visit,
 * GA4's standard opt-out flag `ga-disable-<id>` is set while on them. The
 * flag is set during render so it is in place before the router's history
 * update that GA4 listens to.
 *
 * Consent (Luật 91/2025, PR cookie consent 20/12/2026): nothing Google is
 * loaded until the visitor presses "Đồng ý" on the consent bar
 * (components/consent/consent-provider.tsx). Without the provider (tests,
 * old callers) the tags stay off too.
 */
/** GA4's documented opt-out switch; browser only, idempotent. */
function setGa4Disabled(ga4Id: string, disabled: boolean) {
  if (typeof window === 'undefined') return
  Reflect.set(window, `ga-disable-${ga4Id}`, disabled)
}

export function GoogleTagManager({ config }: { config: TrackingConfig }) {
  const pathname = usePathname()
  const tracked = isTrackedPath(pathname)
  const consent = useConsent()

  if (config.ga4Id) setGa4Disabled(config.ga4Id, !tracked)

  if (config.mode === 'none' || !tracked || !consent?.analyticsGranted) return null

  if (config.mode === 'gtm') {
    return (
      <>
        <Script id="gtm-loader" strategy="afterInteractive">
          {consentModeSnippet() + gtmBootstrap(config.gtmId)}
        </Script>
        <noscript>
          <iframe
            src={`https://www.googletagmanager.com/ns.html?id=${config.gtmId}`}
            height="0"
            width="0"
            style={{ display: 'none', visibility: 'hidden' }}
            title="Google Tag Manager"
          />
        </noscript>
      </>
    )
  }

  return (
    <>
      <Script id="ga4-consent" strategy="afterInteractive">
        {consentModeSnippet()}
      </Script>
      <Script id="ga4-gtag-js" src={`https://www.googletagmanager.com/gtag/js?id=${config.ga4Id}`} strategy="afterInteractive" />
      <Script id="ga4-config" strategy="afterInteractive">
        {ga4Bootstrap(config.ga4Id)}
      </Script>
    </>
  )
}
