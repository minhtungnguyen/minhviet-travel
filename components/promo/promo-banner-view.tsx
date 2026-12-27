'use client'

import { useEffect, useRef, useState } from 'react'
import { optimizedSrc } from '@/lib/media/optimized-image'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { PLACEMENT_INFO, bannerHref, bannerRel, type PromoBanner } from '@/lib/promo/promo-banners'
import { cn } from '@/lib/utils'

const ROTATE_MS = 6000

/** Fire-and-forget counter bump. Never blocks the click or throws. */
export function trackBanner(id: string, kind: 'view' | 'click') {
  try {
    const body = JSON.stringify({ id, kind })
    if (navigator.sendBeacon?.(`/api/v1/public/banners/track`, new Blob([body], { type: 'application/json' }))) return
    void fetch('/api/v1/public/banners/track', { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'application/json' } })
  } catch {
    /* counters are best effort */
  }
}

/** Counts a view once, when at least half the banner has been on screen. */
function useViewTracking(id: string) {
  const ref = useRef<HTMLAnchorElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    let done = false
    const observer = new IntersectionObserver(
      (entries) => {
        if (!done && entries.some((e) => e.isIntersecting)) {
          done = true
          trackBanner(id, 'view')
          observer.disconnect()
        }
      },
      { threshold: 0.5 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [id])
  return ref
}

export function BannerCreative({
  banner,
  className,
  eager,
  natural,
}: {
  banner: PromoBanner
  className?: string
  eager?: boolean
  /** Show the whole image at its own shape (tall side banners) instead of cropping to the placement ratio. */
  natural?: boolean
}) {
  const info = PLACEMENT_INFO[banner.placement]
  const ref = useViewTracking(banner.id)
  const style = { '--banner-ar': info.desktopAspect, '--banner-ar-m': info.mobileAspect } as React.CSSProperties
  return (
    <a
      ref={ref}
      href={bannerHref(banner)}
      target={banner.openInNewTab ? '_blank' : undefined}
      rel={bannerRel(banner)}
      onClick={() => trackBanner(banner.id, 'click')}
      style={style}
      className={cn(
        'group relative block overflow-hidden rounded-2xl bg-secondary',
        natural ? 'shadow-lg shadow-mv-deep-navy/10' : '[aspect-ratio:var(--banner-ar-m)] md:[aspect-ratio:var(--banner-ar)]',
        className,
      )}
    >
      <picture>
        {banner.imageMobile && <source media="(max-width: 767px)" srcSet={optimizedSrc(banner.imageMobile, 1200)} />}
        <img
          src={optimizedSrc(banner.imageDesktop, 1920)}
          alt={banner.alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          className={cn(
            'transition-transform duration-500 group-hover:scale-[1.02]',
            natural ? 'block h-auto w-full' : 'size-full object-cover',
          )}
        />
      </picture>

      {banner.isSponsored && (
        <span className="absolute left-2 top-2 rounded-md bg-black/55 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-white backdrop-blur-sm">
          Tài trợ{banner.sponsorName ? ` · ${banner.sponsorName}` : ''}
        </span>
      )}
      {!banner.isSponsored && banner.badgeLabel && (
        <span
          className={cn(
            'text-[10px] font-medium uppercase tracking-wide',
            // Tall banners: a caption under the image, so the label never covers the artwork.
            natural
              ? 'block bg-mv-deep-navy px-2 py-1 text-center text-white/90'
              : 'absolute bottom-2 left-2 rounded-md bg-black/55 px-1.5 py-0.5 text-white backdrop-blur-sm',
          )}
        >
          {banner.badgeLabel}
        </span>
      )}
    </a>
  )
}

/** One banner, or several rotating every few seconds (pauses on hover and for reduced motion). */
export function PromoBannerRotator({
  banners,
  className,
  natural,
}: {
  banners: PromoBanner[]
  className?: string
  natural?: boolean
}) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const count = banners.length

  useEffect(() => {
    if (count < 2 || paused) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % count), ROTATE_MS)
    return () => window.clearInterval(timer)
  }, [count, paused])

  if (count === 0) return null
  if (count === 1) return <BannerCreative banner={banners[0]} className={className} natural={natural} />

  const go = (delta: number) => setIndex((i) => (i + delta + count) % count)
  return (
    <div
      className={cn('relative', className)}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      aria-roledescription="carousel"
      aria-label="Banner quảng cáo"
    >
      {/* Only the visible slide is mounted, so hidden slides never count a view. */}
      <BannerCreative key={banners[index].id} banner={banners[index]} natural={natural} className="animate-in fade-in duration-700" />
      <button type="button" onClick={() => go(-1)} aria-label="Banner trước" className="absolute left-2 top-1/2 hidden -translate-y-1/2 rounded-full bg-white/80 p-1.5 text-foreground shadow hover:bg-white md:block">
        <ChevronLeft className="size-4" />
      </button>
      <button type="button" onClick={() => go(1)} aria-label="Banner sau" className="absolute right-2 top-1/2 hidden -translate-y-1/2 rounded-full bg-white/80 p-1.5 text-foreground shadow hover:bg-white md:block">
        <ChevronRight className="size-4" />
      </button>
      <div className="absolute inset-x-0 bottom-2 flex justify-center gap-1.5">
        {banners.map((banner, i) => (
          <button
            key={banner.id}
            type="button"
            onClick={() => setIndex(i)}
            aria-label={`Banner ${i + 1}`}
            aria-current={i === index}
            className={cn('h-1.5 rounded-full transition-all', i === index ? 'w-5 bg-white' : 'w-1.5 bg-white/60')}
          />
        ))}
      </div>
    </div>
  )
}
