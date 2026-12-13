'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { cn } from '@/lib/utils'
import type { FlightHeroSlide } from '@/lib/flight/flight-page-content'

/**
 * Large photo of the /ve-may-bay hero: 1–5 photos that cross-fade on their
 * own (like a photo frame on a shelf that changes picture every few
 * seconds). Pauses while hovered/focused or when the tab is hidden, never
 * auto-plays for visitors who asked for reduced motion, and can be swiped
 * on a phone or switched with the dots. Photos are never cropped by the
 * frame beyond object-cover on a 4:3 box, so 4:3 photos show whole.
 */
export function FlightHeroSlider({ slides, autoplaySeconds }: { slides: FlightHeroSlide[]; autoplaySeconds: number }) {
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)
  const touchStartX = useRef<number | null>(null)
  const count = slides.length

  const go = useCallback((index: number) => setActive(((index % count) + count) % count), [count])

  useEffect(() => {
    if (count < 2 || paused) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') setActive((i) => (i + 1) % count)
    }, autoplaySeconds * 1000)
    return () => window.clearInterval(id)
  }, [count, paused, autoplaySeconds])

  return (
    <div
      className="absolute inset-0"
      role={count > 1 ? 'region' : undefined}
      aria-roledescription={count > 1 ? 'carousel' : undefined}
      aria-label={count > 1 ? 'Ảnh hàng không' : undefined}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null
      }}
      onTouchEnd={(e) => {
        const start = touchStartX.current
        touchStartX.current = null
        const end = e.changedTouches[0]?.clientX
        if (start == null || end == null || count < 2) return
        const dx = end - start
        if (Math.abs(dx) > 40) go(active + (dx < 0 ? 1 : -1))
      }}
      onKeyDown={(e) => {
        if (count < 2) return
        if (e.key === 'ArrowRight') go(active + 1)
        if (e.key === 'ArrowLeft') go(active - 1)
      }}
    >
      {slides.map((slide, i) => (
        <div
          key={`${slide.src}-${i}`}
          className={cn(
            'absolute inset-0 transition-opacity duration-1000 ease-in-out motion-reduce:transition-none',
            i === active ? 'opacity-100' : 'opacity-0',
          )}
          aria-hidden={i === active ? undefined : true}
          role={count > 1 ? 'group' : undefined}
          aria-roledescription={count > 1 ? 'slide' : undefined}
          aria-label={count > 1 ? `Ảnh ${i + 1} / ${count}` : undefined}
        >
          <Image
            src={slide.src}
            alt={slide.alt}
            fill
            priority={i === 0}
            sizes="(min-width: 1024px) 560px, 100vw"
            className="object-cover"
          />
        </div>
      ))}

      {count > 1 && (
        <div className="absolute left-4 top-4 z-10 flex items-center gap-1.5 rounded-full bg-black/25 px-2.5 py-2 backdrop-blur-sm">
          {slides.map((slide, i) => (
            <button
              key={`dot-${slide.src}-${i}`}
              type="button"
              onClick={() => go(i)}
              aria-label={`Xem ảnh ${i + 1}`}
              aria-current={i === active ? 'true' : undefined}
              className={cn(
                'h-2 rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white',
                i === active ? 'w-6 bg-white' : 'w-2 bg-white/60 hover:bg-white/90',
              )}
            />
          ))}
        </div>
      )}
    </div>
  )
}
