'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { MessageCircle, Phone, Sparkles } from 'lucide-react'
import { useSiteInfo } from '@/components/site/site-info-provider'
import { getPageTitle, getPageUrl } from '@/lib/attribution/browser'
import { cn } from '@/lib/utils'
import { useMascotReplacesDesktopZalo } from '@/components/mascot/mascot-visibility'

/**
 * Floating contact buttons on every public page (rendered by SiteChrome).
 *
 * - Phone: a slim bar fixed to the bottom, three equal buttons
 *   Zalo · Gọi · Messenger, in thumb reach and never over the content
 *   (SiteChrome pads <main> by the bar's height).
 * - Desktop: one Zalo button bottom-right; hover or keyboard focus opens
 *   Gọi and Messenger above it.
 *
 * Plain links only (zalo.me, tel:, m.me): no Facebook chat plugin, no
 * Zalo widget script, no popup that opens by itself. Nothing loads until
 * the visitor taps. Links come from Admin → Cài đặt; an empty Messenger
 * link hides that button (the phone bar then shows "Tư vấn").
 *
 * Zalo and Messenger links cannot carry a pre-written message, so on tap
 * the question about the current page ("Tour X — link") is copied to the
 * clipboard and a short note says to paste it. Sales sees straight away
 * which product the customer means.
 *
 * Presses are counted by the site-wide listener in AttributionCapture
 * (data-contact on each link).
 */

const ZALO_BLUE = '#0068FF'

function ZaloMark({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn('font-display font-extrabold tracking-tight', className)}>
      Zalo
    </span>
  )
}

/** The question the customer can paste, or null on pages with no product. */
function buildQuestion(): string | null {
  if (typeof window === 'undefined') return null
  const path = window.location.pathname
  if (path === '/' || path === '/contact') return null
  const title = getPageTitle()
  if (!title) return null
  return `Chào Minh Việt Travel, mình muốn tư vấn: ${title}\n${getPageUrl()}`
}

export function ContactDock() {
  const { hotline, zaloChatUrl, messengerUrl } = useSiteInfo()
  // Computer: Phượng's round button (with Zalo, Messenger, Gọi inside) takes this corner.
  const mascotHasCorner = useMascotReplacesDesktopZalo()
  const [note, setNote] = useState<string | null>(null)

  useEffect(() => {
    if (!note) return
    const timer = setTimeout(() => setNote(null), 4500)
    return () => clearTimeout(timer)
  }, [note])

  const copyQuestion = () => {
    const question = buildQuestion()
    if (!question || !navigator.clipboard) return
    navigator.clipboard.writeText(question).then(
      () => setNote('Đã chép câu hỏi về trang này. Dán vào khung chat để gửi.'),
      () => {},
    )
  }

  const zalo = {
    href: zaloChatUrl,
    target: '_blank',
    rel: 'noopener noreferrer',
    'data-contact': 'zalo',
    onClick: copyQuestion,
  } as const
  const call = { href: `tel:${hotline.tel}`, 'data-contact': 'phone' } as const
  const messenger = messengerUrl
    ? ({ href: messengerUrl, target: '_blank', rel: 'noopener noreferrer', 'data-contact': 'messenger', onClick: copyQuestion } as const)
    : null

  return (
    <>
      {/* Toast: polite live region, never steals focus. */}
      <div
        role="status"
        aria-live="polite"
        className={cn(
          'pointer-events-none fixed inset-x-4 bottom-44 z-50 mx-auto max-w-sm rounded-xl bg-mv-deep-navy px-4 py-3 text-center text-sm font-medium text-white shadow-soft-lg transition-opacity duration-300 sm:inset-x-auto sm:right-24 sm:bottom-36',
          note ? 'opacity-100' : 'opacity-0',
        )}
      >
        {note}
      </div>

      {/* Phone: slim bottom bar. */}
      <nav
        aria-label="Liên hệ nhanh"
        data-track-location="contact_dock_mobile"
        data-contact-dock
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg sm:hidden"
      >
        <div className="grid h-16 grid-cols-3">
          <a {...zalo} className="flex flex-col items-center justify-center gap-0.5 text-white" style={{ backgroundColor: ZALO_BLUE }}>
            <ZaloMark className="text-base leading-none" />
            <span className="text-[11px] font-semibold">Nhắn Zalo</span>
          </a>
          <a {...call} className="flex flex-col items-center justify-center gap-1 text-xs font-semibold text-foreground/85">
            <Phone className="size-5 text-primary" aria-hidden />
            Gọi ngay
          </a>
          {messenger ? (
            <a {...messenger} className="flex flex-col items-center justify-center gap-1 text-xs font-semibold text-foreground/85">
              <MessageCircle className="size-5 text-primary" aria-hidden />
              Messenger
            </a>
          ) : (
            <Link href="/contact" className="flex flex-col items-center justify-center gap-1 text-xs font-semibold text-foreground/85">
              <Sparkles className="size-5 text-primary" aria-hidden />
              Tư vấn
            </Link>
          )}
        </div>
      </nav>

      {/* Desktop: Zalo button that opens Gọi / Messenger on hover or focus. */}
      <div data-track-location="contact_dock_desktop" className={cn('group fixed right-6 bottom-6 z-40 hidden flex-col items-end gap-3', !mascotHasCorner && 'sm:flex')}>
        <div className="flex translate-y-2 flex-col items-end gap-2 opacity-0 transition-all duration-200 group-focus-within:pointer-events-auto group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:translate-y-0 group-hover:opacity-100 pointer-events-none">
          {messenger && (
            <a {...messenger} className="flex items-center gap-2 rounded-full bg-white py-2 pr-4 pl-2 text-sm font-semibold text-mv-deep-navy shadow-soft-lg ring-1 ring-border hover:ring-primary">
              <span className="grid size-8 place-items-center rounded-full bg-primary/10 text-primary">
                <MessageCircle className="size-4" aria-hidden />
              </span>
              Messenger
            </a>
          )}
          <a {...call} className="flex items-center gap-2 rounded-full bg-white py-2 pr-4 pl-2 text-sm font-semibold text-mv-deep-navy shadow-soft-lg ring-1 ring-border hover:ring-primary">
            <span className="grid size-8 place-items-center rounded-full bg-primary/10 text-primary">
              <Phone className="size-4" aria-hidden />
            </span>
            {hotline.display}
          </a>
        </div>
        <a
          {...zalo}
          aria-label="Nhắn Zalo cho Minh Việt Travel"
          className="grid size-14 place-items-center rounded-full text-white shadow-soft-lg ring-4 ring-white transition-transform duration-200 hover:scale-105 focus-visible:scale-105"
          style={{ backgroundColor: ZALO_BLUE }}
        >
          <ZaloMark className="text-[15px]" />
        </a>
      </div>
    </>
  )
}
