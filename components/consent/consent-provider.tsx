'use client'

import Link from 'next/link'
import { createContext, useCallback, useContext, useState, useSyncExternalStore } from 'react'
import { usePathname } from 'next/navigation'
import type { ConsentContent } from '@/lib/consent/consent-content'
import { CONSENT_EVENT, CONSENT_STORAGE_KEY, gaCookieNames, readConsent, serializeConsent, type ConsentStatus } from '@/lib/consent/consent'
import { isTrackedPath } from '@/lib/analytics/tracking'

type ConsentState = {
  /** null = not chosen yet (or not read yet on the first render). */
  status: ConsentStatus | null
  /** True when the visitor allowed analytics AND the bar is switched on in CMS. */
  analyticsGranted: boolean
  content: ConsentContent
  reopen: () => void
}

const ConsentContext = createContext<ConsentState | null>(null)

function subscribeConsent(onChange: () => void) {
  window.addEventListener(CONSENT_EVENT, onChange)
  window.addEventListener('storage', onChange)
  return () => {
    window.removeEventListener(CONSENT_EVENT, onChange)
    window.removeEventListener('storage', onChange)
  }
}

/** Used only when the browser blocks storage: the choice then lasts until the page is reloaded. */
let memoryChoice: ConsentStatus | null = null
const readStatus = (): ConsentStatus | null => readConsent()?.status ?? memoryChoice

export function useConsent(): ConsentState | null {
  return useContext(ConsentContext)
}

function clearGaCookies() {
  const host = window.location.hostname
  const domains = ['', host, `.${host.replace(/^www\./, '')}`]
  for (const name of gaCookieNames(document.cookie)) {
    for (const d of domains) document.cookie = `${name}=; Max-Age=0; path=/${d ? `; domain=${d}` : ''}`
  }
}

/**
 * Holds the visitor's choice and shows the bar until they choose. Text from
 * CMS (lib/consent/consent-content.ts). The choice stays in the visitor's
 * browser only; nothing is sent to our server.
 */
export function ConsentProvider({ content, children }: { content: ConsentContent; children: React.ReactNode }) {
  // 'unknown' = server render / first hydration pass: the bar waits so it never flashes for a visitor who already chose.
  const snapshot = useSyncExternalStore(subscribeConsent, readStatus, () => 'unknown' as const)
  const ready = snapshot !== 'unknown'
  const status: ConsentStatus | null = ready ? snapshot : null
  const [open, setOpen] = useState(false)
  const pathname = usePathname()

  const choose = useCallback((next: ConsentStatus) => {
    const before = readConsent()?.status
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, serializeConsent(next, new Date()))
    } catch {
      // Storage blocked: the choice lasts until reload.
    }
    memoryChoice = next
    setOpen(false)
    window.dispatchEvent(new Event(CONSENT_EVENT))
    if (next === 'denied' && before === 'granted') {
      // Google tags already on the page: tell them, clear their cookies, then reload so nothing keeps running.
      const w = window as Window & { gtag?: (...a: unknown[]) => void }
      w.gtag?.('consent', 'update', { analytics_storage: 'denied' })
      clearGaCookies()
      window.location.reload()
    }
  }, [])

  const reopen = useCallback(() => setOpen(true), [])
  const on = content.settings.showBar
  const showBar = on && ready && isTrackedPath(pathname) && (open || status === null)

  return (
    <ConsentContext.Provider value={{ status, analyticsGranted: on && status === 'granted', content, reopen }}>
      {children}
      {showBar && (
        <div role="region" aria-label={content.bar.title} className="fixed inset-x-0 bottom-0 z-[60] p-3 sm:p-4">
          <div className="mx-auto flex max-w-4xl flex-col gap-3 rounded-2xl border border-border bg-white p-4 text-sm text-foreground shadow-2xl sm:flex-row sm:items-center sm:gap-5">
            <div className="flex-1">
              <p className="font-semibold">{content.bar.title}</p>
              <p className="mt-1 text-muted-foreground">
                {content.bar.message}{' '}
                <Link href={content.bar.policyHref} className="font-semibold text-mv-journey-blue underline-offset-2 hover:underline">
                  {content.bar.policyLabel}
                </Link>
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <button type="button" onClick={() => choose('denied')} className="flex-1 rounded-full px-4 py-2 font-semibold ring-1 ring-border hover:bg-secondary sm:flex-none">
                {content.bar.rejectLabel}
              </button>
              <button type="button" onClick={() => choose('granted')} className="flex-1 rounded-full bg-mv-journey-blue px-4 py-2 font-semibold text-white hover:brightness-110 sm:flex-none">
                {content.bar.acceptLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConsentContext.Provider>
  )
}

/** Footer link that opens the bar again. Hidden when the bar is switched off in CMS. */
export function ConsentSettingsLink({ className }: { className?: string }) {
  const consent = useConsent()
  if (!consent || !consent.content.settings.showBar) return null
  return (
    <button type="button" onClick={consent.reopen} className={className}>
      {consent.content.footer.reopenLabel}
    </button>
  )
}
