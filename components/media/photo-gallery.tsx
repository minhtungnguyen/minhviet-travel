'use client'

import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Expand, Images } from 'lucide-react'
import { clearEarlyPhotoClick, takeEarlyPhotoClick } from '@/lib/media/early-photo-click'
import type { ViewerPhoto } from '@/lib/media/viewer-photos'
import { cn } from '@/lib/utils'

// Its code is downloaded on the first click, so pages stay as light as before.
const PhotoViewer = lazy(() => import('@/components/media/photo-viewer'))

/** Button in the viewer that closes it and goes to a block of the same page (id). */
export type ViewerCta = { label: string; targetId: string }

const GalleryContext = createContext<{ open: (index: number) => void; count: number } | null>(null)

/**
 * The viewer's open/close state, for components that draw their own photos.
 * `history` off: no Back-button step (inside Admin forms).
 */
export function usePhotoViewer({ photos, title, cta, history = true }: { photos: ViewerPhoto[]; title: string; cta?: ViewerCta; history?: boolean }) {
  const [at, setAt] = useState<number | null>(null)
  const goTo = useRef<string | null>(null)
  const isOpen = at !== null
  const opened = useRef(false)

  const open = useCallback(
    (index: number) => {
      clearEarlyPhotoClick()
      // One click can arrive twice while the page is starting: once from React, once remembered.
      if (opened.current) return
      opened.current = true
      // An extra history entry, so the phone's Back button closes the photo and stays on the page.
      if (history) window.history.pushState({ mvPhoto: true }, '')
      setAt(index)
    },
    [history],
  )

  const close = useCallback(
    (targetId?: string) => {
      if (!history) {
        opened.current = false
        return setAt(null)
      }
      goTo.current = targetId ?? null
      window.history.back() // → popstate below
    },
    [history],
  )

  useEffect(() => {
    if (!isOpen || !history) return
    const onPop = () => {
      opened.current = false
      setAt(null)
      const id = goTo.current
      goTo.current = null
      if (id) window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }), 60)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [isOpen, history])

  const viewer = isOpen && (
    <Suspense fallback={null}>
      <PhotoViewer photos={photos} start={at} title={title} cta={cta} onClose={close} />
    </Suspense>
  )
  return { open, viewer }
}

/** For a button marked `data-photo-open`: opens it if it was clicked before the page was ready. */
export function useEarlyPhotoClick(onOpen: () => void) {
  const ref = useRef<HTMLButtonElement>(null)
  const latest = useRef(onOpen)
  useEffect(() => {
    latest.current = onOpen
  })
  useEffect(() => {
    // After every effect of this commit: Next's router must take over `history` first, or Back would reload the page.
    const timer = window.setTimeout(() => {
      if (ref.current && takeEarlyPhotoClick(ref.current)) latest.current()
    })
    return () => window.clearTimeout(timer)
  }, [])
  return ref
}

/**
 * Makes the photos of any page open full screen. The page keeps its own
 * layout and wraps each photo in `<PhotoTrigger index>`; the full list goes
 * in `photos`, including photos the layout has no room for.
 */
export function PhotoGallery({ photos, title, cta, children }: { photos: ViewerPhoto[]; title: string; cta?: ViewerCta; children: React.ReactNode }) {
  const { open, viewer } = usePhotoViewer({ photos, title, cta })
  const value = useMemo(() => ({ open, count: photos.length }), [open, photos.length])
  return (
    <GalleryContext.Provider value={value}>
      {children}
      {viewer}
    </GalleryContext.Provider>
  )
}

function useGallery() {
  const gallery = useContext(GalleryContext)
  if (!gallery) throw new Error('PhotoTrigger must be inside PhotoGallery')
  return gallery
}

/** Wraps one photo (an `<Image fill>`): slight zoom on hover, opens on click. */
export function PhotoTrigger({ index, label, className, children }: { index: number; label: string; className?: string; children: React.ReactNode }) {
  const { open } = useGallery()
  const ref = useEarlyPhotoClick(() => open(index))
  return (
    <button
      ref={ref}
      data-photo-open=""
      type="button"
      onClick={() => open(index)}
      aria-label={`Xem ảnh lớn: ${label}`}
      aria-haspopup="dialog"
      className={cn(
        'group/photo relative block cursor-zoom-in overflow-hidden text-left focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-mv-gold',
        '[&_img]:transition-transform [&_img]:duration-500 hover:[&_img]:scale-[1.06] motion-reduce:[&_img]:transform-none',
        className,
      )}
    >
      {children}
      <span aria-hidden className="pointer-events-none absolute inset-0 bg-mv-deep-navy/0 transition-colors duration-300 group-hover/photo:bg-mv-deep-navy/15" />
      <span
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 hidden size-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-mv-deep-navy opacity-0 shadow-lg transition-opacity duration-300 group-hover/photo:opacity-100 sm:grid"
      >
        <Expand className="size-5" />
      </span>
    </button>
  )
}

/** "Xem tất cả N ảnh", placed over a corner of the layout. */
export function PhotoCountButton({ className }: { className?: string }) {
  const { open, count } = useGallery()
  const ref = useEarlyPhotoClick(() => open(0))
  if (count < 2) return null
  return (
    <button
      ref={ref}
      data-photo-open=""
      type="button"
      onClick={() => open(0)}
      aria-haspopup="dialog"
      className={cn(
        'absolute bottom-3 right-3 z-10 inline-flex min-h-10 items-center gap-2 rounded-full bg-white/95 px-4 py-2 text-sm font-bold text-mv-deep-navy shadow-lg ring-1 ring-black/5 transition hover:bg-white focus-visible:outline-3 focus-visible:outline-mv-gold sm:bottom-4 sm:right-4',
        className,
      )}
    >
      <Images className="size-4 text-mv-journey-blue" aria-hidden />
      Xem tất cả {count} ảnh
    </button>
  )
}
