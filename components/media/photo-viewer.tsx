'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from 'lucide-react'
import type { ViewerCta } from '@/components/media/photo-gallery'
import type { ViewerPhoto } from '@/lib/media/viewer-photos'
import { photoFile } from '@/lib/media/optimized-image'
import { clampZoom, fitPhoto, NO_ZOOM, zoomAt, type Size, type Zoom } from '@/lib/media/photo-zoom'
import { cn } from '@/lib/utils'

const TAP_ZOOM = 2.5
const ICON_BUTTON = 'grid size-11 shrink-0 place-items-center rounded-full bg-slate-700/80 text-white backdrop-blur-sm transition hover:bg-slate-600 focus-visible:outline-3 focus-visible:outline-mv-gold disabled:opacity-35'

type Gesture = {
  pointers: Map<number, { x: number; y: number }>
  start: { x: number; y: number; zoom: Zoom; distance: number }
  axis: 'x' | 'y' | null
  moved: boolean
  lastTap: { at: number; x: number; y: number }
}

/**
 * Full-screen photos. A native modal `<dialog>`: the browser itself keeps the
 * keyboard inside, puts it above every floating button, closes on Esc and
 * returns the focus to the photo that was clicked.
 *
 * Mouse: click to zoom, drag to move, wheel to zoom. Touch: swipe sideways,
 * swipe down to close, two fingers or a double tap to zoom. Keys: ← → + − Esc.
 */
export default function PhotoViewer({
  photos,
  start,
  title,
  cta,
  onClose,
}: {
  photos: ViewerPhoto[]
  start: number
  title: string
  cta?: ViewerCta
  onClose: (targetId?: string) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const thumbs = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState(start)
  const [zoom, setZoom] = useState<Zoom>(NO_ZOOM)
  const [drag, setDrag] = useState({ x: 0, y: 0 })
  const [busy, setBusy] = useState(false) // a finger or the mouse is down: no animation
  const [room, setRoom] = useState<Size>({ width: 0, height: 0 })
  const [sizes, setSizes] = useState<Record<string, Size>>({})
  const gesture = useRef<Gesture>({ pointers: new Map(), start: { x: 0, y: 0, zoom: NO_ZOOM, distance: 0 }, axis: null, moved: false, lastTap: { at: 0, x: 0, y: 0 } })

  const count = photos.length
  const photo = photos[at]
  const natural = sizes[photo.src]
  const shown = natural && room.width ? fitPhoto(natural, room) : room

  const go = useCallback(
    (to: number) => {
      setZoom(NO_ZOOM)
      setDrag({ x: 0, y: 0 })
      setAt((to + count) % count)
    },
    [count],
  )
  const setScale = (scale: number, point = { x: 0, y: 0 }) => setZoom((z) => clampZoom(zoomAt(z, scale, point), shown, room))
  const onSize = useCallback((src: string, size: Size) => setSizes((all) => ({ ...all, [src]: size })), [])

  useLayoutEffect(() => {
    const el = dialog.current
    if (el && !el.open) {
      el.showModal()
      el.querySelector<HTMLElement>('[data-close]')?.focus()
    }
    const root = document.documentElement
    const { overflow, paddingRight } = root.style
    // The scrollbar goes away; keep its width so the page behind does not jump.
    root.style.paddingRight = `${window.innerWidth - root.clientWidth}px`
    root.style.overflow = 'hidden'
    return () => {
      root.style.overflow = overflow
      root.style.paddingRight = paddingRight
      el?.close()
    }
  }, [])

  useEffect(() => {
    const el = stage.current
    if (!el) return
    const observer = new ResizeObserver(() => setRoom({ width: el.clientWidth, height: el.clientHeight }))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const strip = thumbs.current
    const thumb = strip?.children[at] as HTMLElement | undefined
    if (strip && thumb) strip.scrollTo({ left: thumb.offsetLeft - (strip.clientWidth - thumb.clientWidth) / 2, behavior: 'smooth' })
  }, [at])

  // React listens to wheel passively, which cannot stop the browser's own zoom.
  const wheelZoom = useRef<(e: WheelEvent) => void>(() => {})
  useEffect(() => {
    wheelZoom.current = (e) => setScale(zoom.scale * Math.exp(-e.deltaY / 400), fromCentre(e))
  })
  useEffect(() => {
    const el = stage.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      wheelZoom.current(e)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  function fromCentre(e: { clientX: number; clientY: number }) {
    const box = stage.current!.getBoundingClientRect()
    return { x: e.clientX - box.left - box.width / 2, y: e.clientY - box.top - box.height / 2 }
  }

  function begin() {
    const g = gesture.current
    const [a, b] = [...g.pointers.values()]
    g.start = { x: b ? (a.x + b.x) / 2 : a.x, y: b ? (a.y + b.y) / 2 : a.y, zoom, distance: b ? Math.hypot(a.x - b.x, a.y - b.y) : 0 }
    g.axis = null
  }

  function onPointerDown(e: React.PointerEvent) {
    if (e.button !== 0) return
    const g = gesture.current
    e.currentTarget.setPointerCapture(e.pointerId)
    if (g.pointers.size === 0) g.moved = false
    if (g.pointers.size === 2) return
    g.pointers.set(e.pointerId, fromCentre(e))
    if (g.pointers.size === 2) g.moved = true
    setDrag({ x: 0, y: 0 })
    setBusy(true)
    begin()
  }

  function onPointerMove(e: React.PointerEvent) {
    const g = gesture.current
    if (!g.pointers.has(e.pointerId)) return
    g.pointers.set(e.pointerId, fromCentre(e))
    const [a, b] = [...g.pointers.values()]
    if (b) {
      const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      const scaled = zoomAt(g.start.zoom, (g.start.zoom.scale * Math.hypot(a.x - b.x, a.y - b.y)) / (g.start.distance || 1), g.start)
      setZoom(clampZoom({ ...scaled, x: scaled.x + middle.x - g.start.x, y: scaled.y + middle.y - g.start.y }, shown, room))
      return
    }
    const dx = a.x - g.start.x
    const dy = a.y - g.start.y
    if (!g.moved && Math.hypot(dx, dy) < 8) return
    g.moved = true
    if (zoom.scale > 1) {
      setZoom(clampZoom({ scale: g.start.zoom.scale, x: g.start.zoom.x + dx, y: g.start.zoom.y + dy }, shown, room))
      return
    }
    g.axis ??= Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y'
    setDrag(g.axis === 'x' ? { x: count > 1 ? dx : dx / 4, y: 0 } : { x: 0, y: Math.max(0, dy) })
  }

  function onPointerUp(e: React.PointerEvent) {
    const g = gesture.current
    if (!g.pointers.delete(e.pointerId)) return
    if (g.pointers.size > 0) return begin() // one of two fingers lifted: carry on moving with the other
    setBusy(false)
    const point = fromCentre(e)
    if (g.moved) {
      if (e.type === 'pointercancel') return setDrag({ x: 0, y: 0 })
      if (drag.y > 110) return onClose()
      if (count > 1 && Math.abs(drag.x) > Math.min(90, room.width / 6)) return go(at + (drag.x < 0 ? 1 : -1))
      return setDrag({ x: 0, y: 0 })
    }
    const outside = Math.abs(point.x) > shown.width / 2 || Math.abs(point.y) > shown.height / 2
    if (outside && zoom.scale === 1) return onClose()
    const toggle = () => setScale(zoom.scale > 1 ? 1 : TAP_ZOOM, point)
    if (e.pointerType === 'mouse') return toggle()
    const double = e.timeStamp - g.lastTap.at < 320 && Math.hypot(point.x - g.lastTap.x, point.y - g.lastTap.y) < 40
    g.lastTap = double ? { at: 0, x: 0, y: 0 } : { at: e.timeStamp, ...point }
    if (double) toggle()
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.key === 'ArrowRight' && count > 1) go(at + 1)
    else if (e.key === 'ArrowLeft' && count > 1) go(at - 1)
    else if (e.key === '+' || e.key === '=') setScale(zoom.scale + 0.75)
    else if (e.key === '-') setScale(zoom.scale - 0.75)
    else return
    e.preventDefault()
  }

  const around = count === 1 ? [0] : count === 2 ? [0, at === 0 ? 1 : -1] : [-1, 0, 1]
  return (
    <dialog
      ref={dialog}
      aria-label={`Ảnh: ${title}`}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onKeyDown={onKeyDown}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden border-0 bg-transparent p-0 text-white backdrop:bg-transparent open:flex open:flex-col"
    >
      <div aria-hidden className="absolute inset-0 bg-[#070d1a]/[0.985] transition-opacity" style={{ opacity: 1 - Math.min(0.6, drag.y / 400) }} />

      <header className="relative z-20 flex items-center gap-2 px-3 py-2.5 sm:gap-3 sm:px-5">
        <p className="min-w-0 flex-1 truncate text-sm text-white/80">
          <span aria-live="polite" className="mr-3 inline-block rounded-full bg-slate-700/80 px-3 py-1 font-bold tabular-nums text-white">
            <span className="sr-only">Ảnh </span>
            {at + 1}/{count}
          </span>
          <span className={cn('hidden sm:inline', zoom.scale > 1 && 'sm:hidden')}>{title}</span>
        </p>
        {cta && (
          <button
            type="button"
            onClick={() => onClose(cta.targetId)}
            className="min-h-10 shrink-0 rounded-full bg-mv-gold px-4 text-sm font-bold text-mv-deep-navy transition hover:brightness-110 focus-visible:outline-3 focus-visible:outline-white"
          >
            {cta.label}
          </button>
        )}
        <button type="button" aria-label="Thu nhỏ" disabled={zoom.scale <= 1} onClick={() => setScale(zoom.scale - 0.75)} className={cn(ICON_BUTTON, 'hidden sm:grid')}>
          <ZoomOut className="size-5" />
        </button>
        <button type="button" aria-label="Phóng to" disabled={zoom.scale >= 4} onClick={() => setScale(zoom.scale + 0.75)} className={cn(ICON_BUTTON, 'hidden sm:grid')}>
          <ZoomIn className="size-5" />
        </button>
        <button type="button" aria-label="Đóng" data-close onClick={() => onClose()} className={ICON_BUTTON}>
          <X className="size-5" />
        </button>
      </header>

      <div className="relative z-10 min-h-0 flex-1 sm:px-20">
        <div
          ref={stage}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className={cn('relative size-full touch-none select-none', zoom.scale > 1 ? (busy ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in')}
        >
          {around.map((d) => {
            const i = (at + d + count) % count
            const current = d === 0
            return (
              <div
                key={i}
                aria-hidden={!current}
                className={cn('absolute inset-0 grid place-items-center', !busy && 'transition-transform duration-300 ease-out motion-reduce:transition-none', !current && 'pointer-events-none')}
                style={{ transform: `translate3d(calc(${d * 115}% + ${drag.x}px), ${current ? drag.y : 0}px, 0)` }}
              >
                <FullPhoto photo={photos[i]} room={room} zoom={current ? zoom : NO_ZOOM} still={busy} onSize={onSize} />
              </div>
            )
          })}
        </div>
        {count > 1 && (
          <>
            <button type="button" aria-label="Ảnh trước" onClick={() => go(at - 1)} className={cn(ICON_BUTTON, 'absolute left-4 top-1/2 hidden size-12 -translate-y-1/2 sm:grid')}>
              <ChevronLeft className="size-6" />
            </button>
            <button type="button" aria-label="Ảnh tiếp theo" onClick={() => go(at + 1)} className={cn(ICON_BUTTON, 'absolute right-4 top-1/2 hidden size-12 -translate-y-1/2 sm:grid')}>
              <ChevronRight className="size-6" />
            </button>
          </>
        )}
      </div>

      {/* While zoomed in, the photo has the whole screen; caption and strip come back at 1×. */}
      <footer className={cn('relative z-20 transition-opacity', zoom.scale > 1 && 'pointer-events-none opacity-0', 'pb-[max(0.75rem,env(safe-area-inset-bottom))]')}>
        <p className="mx-auto min-h-10 max-w-3xl px-4 py-2.5 text-center text-sm leading-snug text-white/90">{photo.caption}</p>
        {count > 1 && (
          <div ref={thumbs} className="relative mx-auto flex w-fit max-w-full gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none]">
            {photos.map((p, i) => (
              <button
                key={i}
                type="button"
                onClick={() => go(i)}
                aria-label={`Xem ảnh ${i + 1}`}
                aria-current={i === at}
                className={cn('h-12 w-16 shrink-0 overflow-hidden rounded-lg transition focus-visible:outline-3 focus-visible:outline-mv-gold sm:h-16 sm:w-24', i === at ? 'ring-2 ring-white' : 'opacity-50 hover:opacity-90')}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- one small file, same address as below */}
                <img src={photoFile(p.src, 256)} alt="" loading="lazy" decoding="async" draggable={false} onError={(e) => {
                    if (p.fallbackSrc && !e.currentTarget.src.endsWith(p.fallbackSrc)) e.currentTarget.src = p.fallbackSrc
                  }} className="size-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </footer>
    </dialog>
  )
}

/** Light file first (often already on the page), swapped for the sharp one once that has arrived. */
function FullPhoto({ photo: wanted, room, zoom, still, onSize }: { photo: ViewerPhoto; room: Size; zoom: Zoom; still: boolean; onSize: (src: string, size: Size) => void }) {
  // A supplier's site can move or drop a photo: use the stand-in the page shows, else say so.
  const [failed, setFailed] = useState(false)
  const photo = failed && wanted.fallbackSrc ? { ...wanted, src: wanted.fallbackSrc } : wanted
  const [file, setFile] = useState<{ src: string; size?: Size; sharp: boolean }>({ src: photoFile(photo.src, 640), sharp: false })
  const zoomed = zoom.scale > 1
  const native = file.sharp ? file.size : undefined

  useEffect(() => {
    let live = true
    // A phone screen is full at 1200 px; zooming in asks for more, when the photo has more.
    const width = zoomed ? 2560 : window.innerWidth * window.devicePixelRatio <= 1300 ? 1200 : 1920
    if (native && (native.width < 1200 || native.width >= width)) return
    const loader = new window.Image()
    loader.onload = () => {
      if (!live) return
      const size = { width: loader.naturalWidth, height: loader.naturalHeight }
      setFile({ src: loader.src, size, sharp: true })
      onSize(wanted.src, size)
    }
    loader.src = photoFile(photo.src, width)
    return () => {
      live = false
    }
  }, [photo.src, wanted.src, zoomed, native, onSize])

  // Until the sharp file is here only the proportions are known, so the light one fills the stage.
  const size = native ?? (file.size && (file.size.width < 640 ? file.size : { width: file.size.width * 10, height: file.size.height * 10 }))
  const fit = size && room.width ? fitPhoto(size, room) : undefined
  if (failed && !wanted.fallbackSrc) return <p className="px-6 text-center text-white/80">Ảnh này chưa tải được, mời quý khách xem ảnh khác.</p>
  return (
    // eslint-disable-next-line @next/next/no-img-element -- the photo's own pixel size decides how large it is shown
    <img
      src={file.src}
      alt={photo.alt}
      draggable={false}
      onError={() => {
        if (failed) return
        setFailed(true)
        if (wanted.fallbackSrc) setFile({ src: photoFile(wanted.fallbackSrc, 640), sharp: false })
      }}
      onLoad={(e) => {
        const el = e.currentTarget
        setFile((f) => (f.size ? f : { ...f, size: { width: el.naturalWidth, height: el.naturalHeight } }))
      }}
      className={cn('max-w-none rounded-sm shadow-2xl', !fit && 'opacity-0', !still && 'transition-transform duration-300 ease-out motion-reduce:transition-none')}
      style={{ width: fit?.width, height: fit?.height, transform: `translate3d(${zoom.x}px, ${zoom.y}px, 0) scale(${zoom.scale})` }}
    />
  )
}
