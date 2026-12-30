'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Pause, Play } from 'lucide-react'
import type { SpotlightContent } from '@/types/homepage'
import { cn } from '@/lib/utils'

const SLIDE_MS = 6000

/**
 * Moving banner under "Khám phá Hải Phòng" on the homepage: a photo or a
 * short muted video per slide, a slow zoom and a progress bar. It moves to
 * catch the eye but never flashes, stops while the visitor points at it, has
 * a pause button, and stays still for visitors who asked for less motion.
 * Slides are edited in Admin → Nội dung trang → Trang chủ → Banner động.
 */
export function SpotlightBanner({ spotlight, className }: { spotlight: SpotlightContent; className?: string }) {
  const { slides } = spotlight
  const root = useRef<HTMLElement>(null)
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [inView, setInView] = useState(false)
  /** Photos and videos are requested only once the banner has been near the screen. */
  const [seen, setSeen] = useState(false)
  const [calm, setCalm] = useState(true)
  const [videoAllowed, setVideoAllowed] = useState(false)

  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const wide = window.matchMedia('(min-width: 1024px)')
    const sync = () => {
      const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
      setCalm(motion.matches)
      setVideoAllowed(wide.matches && !motion.matches && !saveData)
    }
    sync()
    motion.addEventListener('change', sync)
    wide.addEventListener('change', sync)
    const observer = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting)
        if (entry.isIntersecting) setSeen(true)
      },
      { threshold: 0.25 },
    )
    if (root.current) observer.observe(root.current)
    return () => {
      motion.removeEventListener('change', sync)
      wide.removeEventListener('change', sync)
      observer.disconnect()
    }
  }, [])

  const running = inView && !paused && !hovered && !calm

  return (
    <section
      ref={root}
      aria-roledescription="carousel"
      aria-label={spotlight.label}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={(e) => e.target.matches(':focus-visible') && setHovered(true)}
      onBlur={() => setHovered(false)}
      className={cn('relative isolate min-h-[380px] overflow-hidden rounded-2xl bg-mv-royal-deep shadow-soft-lg', className)}
    >
      {slides.map((slide, i) => {
        const on = i === active
        return (
          <div key={`${slide.title}-${i}`} aria-hidden={!on} inert={!on} className={cn('absolute inset-0 transition-opacity duration-700', on ? 'opacity-100' : 'opacity-0')}>
            <div className={cn('absolute inset-0', on && !calm && 'mv-spotlight-zoom', !running && '[animation-play-state:paused]')}>
              {(on || seen) && (
                <Image src={slide.image.src} alt={slide.image.alt} fill sizes="(min-width: 1024px) 54vw, 100vw" className="object-cover" />
              )}
              {slide.video && on && seen && videoAllowed && <SlideVideo src={slide.video} playing={running} />}
            </div>
            <div className="absolute inset-0 bg-gradient-to-t from-mv-deep-navy/90 via-mv-deep-navy/45 to-mv-deep-navy/5" />
            <div className="absolute inset-x-0 bottom-0 p-6 pb-12 sm:p-8 sm:pb-14">
              <p className="inline-flex rounded-full bg-mv-gold-light px-3 py-1 text-xs font-bold text-mv-deep-navy">{slide.badge}</p>
              <h3 className="mt-3 max-w-lg text-balance font-display text-2xl font-bold leading-tight text-white sm:text-3xl">{slide.title}</h3>
              <p className="mt-2 max-w-lg text-pretty text-sm leading-relaxed text-white/90 sm:text-base">{slide.description}</p>
              <Link
                href={slide.cta.href}
                className="group relative mt-5 inline-flex items-center gap-2 overflow-hidden rounded-full bg-mv-gold-light px-5 py-3 text-sm font-bold text-mv-deep-navy shadow-md transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-white"
              >
                {on && !calm && <span aria-hidden className="mv-spotlight-shine absolute inset-y-0 -left-1/3 w-1/4 -skew-x-12 bg-white/60" />}
                <span className="relative">{slide.cta.label}</span>
                <ArrowRight className="relative size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Link>
            </div>
          </div>
        )
      })}

      {slides.length > 1 && (
        <div className="absolute inset-x-6 bottom-3 flex items-center gap-2 sm:inset-x-8">
          {slides.map((slide, i) => (
            <button
              key={`${slide.title}-${i}`}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`Xem: ${slide.title}`}
              aria-current={i === active}
              className="flex h-8 flex-1 items-center rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <span className="block h-1 w-full overflow-hidden rounded-full bg-white/35">
                {i === active && (
                  <span
                    key={active}
                    className={cn('block h-full rounded-full bg-mv-gold-light', !calm && 'mv-spotlight-progress', !running && '[animation-play-state:paused]')}
                    // The bar is the clock: when it is full, the next slide comes; pausing it pauses the banner.
                    onAnimationEnd={() => setActive((n) => (n + 1) % slides.length)}
                    style={{ animationDuration: `${SLIDE_MS}ms` }}
                  />
                )}
              </span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPaused((v) => !v)}
            aria-label={paused ? 'Chạy tiếp banner' : 'Dừng banner'}
            className="grid size-8 shrink-0 place-items-center rounded-full bg-white/20 text-white transition-colors hover:bg-white/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            {paused ? <Play className="size-3.5" aria-hidden /> : <Pause className="size-3.5" aria-hidden />}
          </button>
        </div>
      )}
    </section>
  )
}

/** Fades in over the photo once it can play, so a slow line never shows a black box. */
function SlideVideo({ src, playing }: { src: string; playing: boolean }) {
  const ref = useRef<HTMLVideoElement>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const video = ref.current
    if (!video) return
    if (playing) video.play().catch(() => {})
    else video.pause()
  }, [playing])
  return (
    <video
      ref={ref}
      src={src}
      muted
      loop
      playsInline
      preload="auto"
      aria-hidden
      onCanPlay={() => setReady(true)}
      className={cn('absolute inset-0 size-full object-cover transition-opacity duration-700', ready ? 'opacity-100' : 'opacity-0')}
    />
  )
}
