'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { X } from 'lucide-react'
import { isSitewideExcluded, selectBanners, type PromoBanner } from '@/lib/promo/promo-banners'
import { BannerCreative, PromoBannerRotator } from '@/components/promo/promo-banner-view'

const SitewidePromosContext = createContext<PromoBanner[]>([])

/** Root layout hands the live above-footer and popup banners down once. */
export function SitewidePromosProvider({ banners, children }: { banners: PromoBanner[]; children: React.ReactNode }) {
  return <SitewidePromosContext.Provider value={banners}>{children}</SitewidePromosContext.Provider>
}

function useSitewide(placement: 'ABOVE_FOOTER' | 'POPUP') {
  const banners = useContext(SitewidePromosContext)
  const pathname = usePathname() ?? '/'
  if (isSitewideExcluded(pathname)) return []
  return selectBanners(banners, placement, pathname)
}

/** Strip above the footer, rendered by SiteChrome on every public page. */
export function AboveFooterPromo() {
  const banners = useSitewide('ABOVE_FOOTER')
  if (banners.length === 0) return null
  return (
    <section aria-label="Banner quảng cáo" className="bg-background pb-8 pt-4 lg:pb-12">
      <div className="container-mv">
        <PromoBannerRotator banners={banners} />
      </div>
    </section>
  )
}

const POPUP_DELAY_MS = 6000
const seenKey = (id: string) => `mv-promo-popup:${id}`

function seenToday(id: string): boolean {
  try {
    const at = Number(window.localStorage.getItem(seenKey(id)))
    return Number.isFinite(at) && Date.now() - at < 24 * 60 * 60 * 1000
  } catch {
    return false
  }
}

function markSeen(id: string) {
  try {
    window.localStorage.setItem(seenKey(id), String(Date.now()))
  } catch {
    /* private mode: popup may show again, that is fine */
  }
}

/**
 * Pop-up banner: the first eligible one, after a short delay, at most once
 * a day per visitor, and never on top of another open dialog (such as the
 * site announcement).
 */
export function PromoPopup() {
  const banners = useSitewide('POPUP')
  const [banner, setBanner] = useState<PromoBanner | null>(null)
  const candidateIds = banners.map((b) => b.id).join(',')

  useEffect(() => {
    if (!candidateIds) return
    const timer = window.setTimeout(() => {
      if (document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]')) return
      const next = banners.find((b) => !seenToday(b.id))
      if (!next) return
      markSeen(next.id)
      setBanner(next)
    }, POPUP_DELAY_MS)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-run only when the eligible set changes
  }, [candidateIds])

  useEffect(() => {
    if (!banner) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setBanner(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [banner])

  if (!banner) return null
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 p-4 animate-in fade-in" role="dialog" aria-modal="true" aria-label="Ưu đãi" onClick={() => setBanner(null)}>
      <div className="relative w-full max-w-sm animate-in zoom-in-95" onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={() => setBanner(null)} aria-label="Đóng" className="absolute -right-2 -top-2 z-10 rounded-full bg-white p-1.5 text-foreground shadow-lg hover:bg-secondary">
          <X className="size-4" />
        </button>
        <BannerCreative banner={banner} eager className="shadow-2xl" />
      </div>
    </div>
  )
}
