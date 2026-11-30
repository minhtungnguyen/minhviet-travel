'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { Phone, Sparkles, X } from 'lucide-react'
import { MVButton } from '@/components/mv/mv-button'
import { useSiteInfo } from '@/components/site/site-info-provider'
import type { LiveAnnouncement } from '@/lib/announcements/get-live-announcement'

const STORAGE_KEY = 'mv-announcement-dismissed'
const DISMISS_DURATION_MS = 24 * 60 * 60 * 1000
const ANIMATION_MS = 240

/**
 * Native `<dialog>` (same choice as `components/homepage/video-modal.tsx`)
 * so focus trapping, Escape-to-close and a `::backdrop` come from the
 * platform instead of a new modal dependency. `visible` is toggled a frame
 * after `showModal()` (and back off before `close()`) purely to drive the
 * fade+scale transition — the dialog itself is already open/closed by then.
 */
/**
 * Content comes from Admin → Popup / Thông báo (root layout passes the
 * newest live one). No live announcement = no pop-up. Closing hides it for
 * 24 hours; editing it in Admin shows the new version again.
 */
export function AnnouncementModal({ announcement }: { announcement: LiveAnnouncement | null }) {
  if (!announcement) return null
  return <AnnouncementDialog key={announcement.version} announcement={announcement} />
}

/** "<version>|<until ms>" — dismissal only counts for the version that was closed. */
function dismissedFor(version: string): boolean {
  try {
    const [v, until] = (window.localStorage.getItem(STORAGE_KEY) ?? '').split('|')
    return v === version && Date.now() < Number(until)
  } catch {
    return false
  }
}

function AnnouncementDialog({ announcement }: { announcement: LiveAnnouncement }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [visible, setVisible] = useState(false)
  const { hotline, hotlineSecondary } = useSiteInfo()
  // Customer-facing notice: staff working in /admin should never get it.
  const hidden = (usePathname() ?? '').startsWith('/admin')

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || hidden) return

    if (!dismissedFor(announcement.version)) {
      dialog.showModal()
      requestAnimationFrame(() => setVisible(true))
    }
  }, [hidden, announcement.version])

  const dismiss = () => {
    try {
      window.localStorage.setItem(STORAGE_KEY, `${announcement.version}|${Date.now() + DISMISS_DURATION_MS}`)
    } catch {
      // Storage unavailable (private mode, disabled cookies) — the modal
      // will simply reappear next visit, which is an acceptable fallback.
    }
    setVisible(false)
    window.setTimeout(() => dialogRef.current?.close(), ANIMATION_MS)
  }

  if (hidden) return null

  return (
    <dialog
      ref={dialogRef}
      onCancel={(event) => {
        // Escape closes natively and instantly — intercept so the same
        // fade-out + 24h persistence path runs as every other close.
        event.preventDefault()
        dismiss()
      }}
      onClick={(event) => {
        // The backdrop click lands on the <dialog> element itself; content
        // sits in a child wrapper, so this only fires for real backdrop clicks.
        if (event.target === dialogRef.current) dismiss()
      }}
      aria-labelledby="announcement-modal-title"
      className={`m-auto w-[min(560px,92vw)] overflow-hidden rounded-3xl border-0 bg-white p-0 shadow-soft-lg outline-none backdrop:bg-primary/70 open:backdrop:backdrop-blur-md transition-all duration-mv-normal ease-mv-standard ${
        visible ? 'scale-100 opacity-100' : 'scale-95 opacity-0'
      }`}
    >
      <div className="p-6 sm:p-8">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-accent/10 text-accent">
            <Sparkles className="size-6" />
          </div>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Đóng thông báo"
            className="grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors duration-mv-fast hover:bg-secondary hover:text-foreground"
          >
            <X className="size-5" />
          </button>
        </div>

        <p className="eyebrow text-[11px] font-semibold text-accent">Thông báo</p>
        <h2
          id="announcement-modal-title"
          className="mt-2 text-balance font-display text-xl font-bold leading-snug text-primary sm:text-2xl"
        >
          {announcement.title}
        </h2>

        <div className="mt-4 space-y-3 text-pretty text-sm leading-relaxed text-muted-foreground">
          {announcement.paragraphs.map((paragraph, i) => (
            <p key={i} className="whitespace-pre-line">
              {paragraph}
            </p>
          ))}
        </div>

        {announcement.showContacts && (
          <div className="mt-4 flex flex-col gap-2 border-y border-border py-4 sm:flex-row sm:items-center sm:gap-6">
            <a href={`tel:${hotline.tel}`} onClick={dismiss} className="flex items-center gap-2 text-sm font-semibold text-primary transition-colors hover:text-accent">
              <Phone className="size-4 text-accent" /> {hotline.display}
            </a>
            {hotlineSecondary && (
              <a href={`tel:${hotlineSecondary.tel}`} onClick={dismiss} className="flex items-center gap-2 text-sm font-semibold text-primary transition-colors hover:text-accent">
                <Phone className="size-4 text-accent" /> {hotlineSecondary.display}
              </a>
            )}
          </div>
        )}

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          {announcement.linkHref ? (
            <MVButton href={announcement.linkHref} onClick={dismiss} variant="primary" size="md" className="w-full sm:flex-1">
              {announcement.ctaLabel}
            </MVButton>
          ) : (
            <MVButton variant="primary" size="md" onClick={dismiss} className="w-full sm:flex-1">
              {announcement.ctaLabel}
            </MVButton>
          )}

          {announcement.showContacts && (
            <>
              {/* Mobile / tablet: one call action, to the primary hotline */}
              <MVButton href={`tel:${hotline.tel}`} onClick={dismiss} variant="accent" size="md" className="w-full lg:hidden">
                <Phone className="size-4" /> Gọi ngay
              </MVButton>
              {/* Desktop: the primary hotline as a direct call action */}
              <MVButton href={`tel:${hotline.tel}`} onClick={dismiss} variant="accent" size="md" className="hidden flex-1 lg:inline-flex">
                <Phone className="size-4" /> {hotline.display}
              </MVButton>
            </>
          )}
        </div>
      </div>
    </dialog>
  )
}
