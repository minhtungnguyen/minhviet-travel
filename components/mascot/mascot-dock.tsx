'use client'

import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'
import { MessageCircle, Phone, X } from 'lucide-react'
import { useSiteInfo } from '@/components/site/site-info-provider'
import { useMascot } from '@/components/mascot/mascot-provider'
import { fillHotline, telDigits } from '@/lib/mascot/mascot-content'
import { cn } from '@/lib/utils'

/** Visitor chose "Ẩn Phượng": remembered on this device. */
export const MASCOT_HIDDEN_KEY = 'mv-phuong-an'
/** Phượng already waved during this visit. */
const WAVED_KEY = 'mv-phuong-da-chao'

const ZALO_BLUE = '#0068FF'
const CHANGE_EVENT = 'mv-phuong-change'
/** Set when storage is blocked, so "Ẩn" still works for this page view. */
let hiddenInMemory = false

function readSession(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key)
  } catch {
    return '1'
  }
}

function readVisibility(): 'shown' | 'hidden' {
  if (hiddenInMemory) return 'hidden'
  try {
    return window.localStorage.getItem(MASCOT_HIDDEN_KEY) === '1' ? 'hidden' : 'shown'
  } catch {
    return 'shown'
  }
}

function subscribeHidden(onChange: () => void) {
  window.addEventListener('storage', onChange)
  window.addEventListener(CHANGE_EVENT, onChange)
  return () => {
    window.removeEventListener('storage', onChange)
    window.removeEventListener(CHANGE_EVENT, onChange)
  }
}

function hideForThisDevice() {
  try {
    window.localStorage.setItem(MASCOT_HIDDEN_KEY, '1')
  } catch {
    hiddenInMemory = true
  }
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

/**
 * Round mascot button at the bottom right (rendered by SiteChrome, next to
 * ContactDock). Like a receptionist at the door: says hello once, and when
 * asked, points to Zalo, Messenger or the phone. No chat, nothing loads
 * from Zalo/Facebook until the visitor taps a link.
 *
 * - Computer: 64 px disc, 24 px from the bottom, left of the Zalo button.
 * - Phone: 56 px disc, 16 px from the right edge, above the contact bar
 *   (+ safe area). Hidden while a page shows its own sticky booking bar
 *   (`data-mobile-sticky-cta`, see globals.css) so it never covers it.
 * - "Ẩn Phượng" hides it on this device (localStorage).
 * - All text, images and links come from Admin → Nội dung trang →
 *   "Trợ lý Phượng"; empty links fall back to Admin → Cài đặt.
 */
export function MascotDock() {
  const { settings, button, panel } = useMascot()
  const site = useSiteInfo()
  const visibility = useSyncExternalStore(subscribeHidden, readVisibility, () => 'ssr' as const)
  // Read once on the client (nothing is rendered on the server, so no mismatch).
  const [wave] = useState(() => settings.waveOnArrival && readSession(WAVED_KEY) !== '1')
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const panelId = useId()

  // Wave only on the first page of a visit.
  useEffect(() => {
    try {
      window.sessionStorage.setItem(WAVED_KEY, '1')
    } catch {
      // Storage blocked: nothing to remember.
    }
  }, [])

  const close = useCallback((returnFocus: boolean) => {
    setOpen(false)
    if (returnFocus) buttonRef.current?.focus()
  }, [])

  useEffect(() => {
    if (!open) return
    closeRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close(true)
    }
    const onPointer = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) close(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [open, close])

  const hide = () => {
    setOpen(false)
    hideForThisDevice()
  }

  // Server render and first client render: nothing (localStorage unknown).
  if (!settings.showButton || visibility !== 'shown') return null

  const phoneDisplay = panel.phone || site.hotline.display
  const tel = telDigits(panel.phone) ?? site.hotline.tel
  const zaloHref = panel.zaloHref || site.zaloChatUrl
  const messengerHref = panel.messengerHref

  return (
    <div
      ref={rootRef}
      data-track-location="mascot_dock"
      className={cn(
        'mv-mascot-dock fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-40 flex flex-col items-end sm:right-24 sm:bottom-6',
        !settings.showOnPhone && 'max-sm:hidden',
      )}
    >
      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-modal="false"
          aria-labelledby={`${panelId}-title`}
          className="mv-hien absolute right-0 bottom-full mb-3 w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-3xl bg-white text-left shadow-soft-lg ring-1 ring-mv-border-soft"
        >
          <button
            ref={closeRef}
            type="button"
            onClick={() => close(true)}
            aria-label="Đóng"
            className="absolute top-2.5 right-2.5 z-10 grid size-8 place-items-center rounded-full bg-white/90 text-mv-slate ring-1 ring-mv-border-soft hover:text-mv-deep-navy"
          >
            <X className="size-4" aria-hidden />
          </button>
          <div className="flex items-end gap-3 bg-gradient-to-br from-sky-50 via-white to-amber-50 px-4 pt-4">
            {/* eslint-disable-next-line @next/next/no-img-element -- small static mascot, no optimizer (VPS hosting) */}
            <img
              src={panel.image.src}
              alt={panel.image.alt}
              width={112}
              height={112}
              decoding="async"
              className="size-28 shrink-0 object-contain"
            />
            <p id={`${panelId}-title`} className="pb-4 pr-8 font-display text-lg font-extrabold text-mv-deep-navy">
              {panel.title}
            </p>
          </div>
          <div className="px-4 pt-3 pb-4">
            <p className="text-pretty text-sm leading-relaxed text-mv-slate">{fillHotline(panel.message, phoneDisplay)}</p>
            <div className={cn('mt-4 grid gap-2', messengerHref ? 'grid-cols-3' : 'grid-cols-2')}>
              <a
                href={zaloHref}
                target="_blank"
                rel="noopener noreferrer"
                data-contact="zalo"
                className="flex flex-col items-center justify-center gap-1 rounded-2xl px-2 py-2.5 text-xs font-bold text-white"
                style={{ backgroundColor: ZALO_BLUE }}
              >
                <span aria-hidden className="font-display text-sm leading-none font-extrabold">Zalo</span>
                {panel.zaloLabel}
              </a>
              {messengerHref && (
                <a
                  href={messengerHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-contact="messenger"
                  className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-sky-50 px-2 py-2.5 text-xs font-bold text-mv-deep-navy ring-1 ring-sky-100 hover:ring-primary"
                >
                  <MessageCircle className="size-4 text-primary" aria-hidden />
                  {panel.messengerLabel}
                </a>
              )}
              <a
                href={`tel:${tel}`}
                data-contact="phone"
                className="flex flex-col items-center justify-center gap-1 rounded-2xl bg-amber-50 px-2 py-2.5 text-xs font-bold text-mv-deep-navy ring-1 ring-amber-100 hover:ring-amber-400"
              >
                <Phone className="size-4 text-amber-600" aria-hidden />
                {panel.callLabel}
              </a>
            </div>
            <button
              type="button"
              onClick={hide}
              className="mt-3 w-full text-center text-xs font-medium text-mv-slate underline-offset-2 hover:text-mv-deep-navy hover:underline"
            >
              {panel.hideLabel}
            </button>
          </div>
        </div>
      )}

      <div className="group relative">
        <button
          ref={buttonRef}
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          aria-label={button.label}
          title={button.label}
          className="grid size-14 place-items-center overflow-hidden rounded-full border-2 border-[#195daa] bg-white shadow-soft-lg transition-transform duration-200 hover:scale-105 focus-visible:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#195daa] sm:size-16"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- 128 px WebP, no optimizer (VPS hosting) */}
          <img
            src={button.image.src}
            alt=""
            width={56}
            height={56}
            decoding="async"
            className={cn('size-12 object-contain sm:size-14', wave ? 'mv-lac' : 'mv-hien')}
          />
        </button>
        {!open && (
          <button
            type="button"
            onClick={hide}
            aria-label={button.hideLabel}
            title={button.hideLabel}
            className="absolute -top-1.5 -left-1.5 grid size-6 place-items-center rounded-full bg-white text-mv-slate shadow ring-1 ring-mv-border-soft hover:text-mv-deep-navy sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
          >
            <X className="size-3.5" aria-hidden />
          </button>
        )}
      </div>
    </div>
  )
}
