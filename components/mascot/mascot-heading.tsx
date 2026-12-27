'use client'

import { useMascot } from '@/components/mascot/mascot-provider'
import { optimizedSrc } from '@/lib/media/optimized-image'
import type { MascotSpot } from '@/lib/mascot/mascot-content'
import { cn } from '@/lib/utils'

/**
 * Puts Phượng beside a section heading, like a guide standing next to the
 * signboard: the heading keeps its own layout, Phượng sits at the right end
 * of the row (small on phones, bigger on computers) and never covers text.
 * Image and on/off: Admin → Nội dung trang → "Trợ lý Phượng" → spots. Off =
 * the heading renders exactly as before.
 */
export function MascotHeading({
  spot,
  children,
  className,
  onDark = false,
  enabled = true,
}: {
  spot: MascotSpot
  children: React.ReactNode
  /** false = render the heading alone (a shared heading where only one page gets Phượng). */
  enabled?: boolean
  className?: string
  /** Section on a dark background: a soft light disc behind Phượng keeps contrast. */
  onDark?: boolean
}) {
  const { settings, spots } = useMascot()
  const place = spots[spot]
  if (!enabled || !settings.showInPages || !place.show) return <>{children}</>
  return (
    <div className={cn('flex items-start justify-between gap-3 sm:items-end sm:gap-6', className)}>
      <div className="min-w-0 flex-1">{children}</div>
      <MascotSpotImage spot={spot} onDark={onDark} />
    </div>
  )
}

/** Just the image of one spot (for places that are not a heading, e.g. a loading screen). */
export function MascotSpotImage({
  spot,
  onDark = false,
  eager = false,
  className,
}: {
  spot: MascotSpot
  onDark?: boolean
  /** Shown at once (a loading screen), not when scrolled to. */
  eager?: boolean
  className?: string
}) {
  const { settings, spots } = useMascot()
  const place = spots[spot]
  if (!settings.showInPages || !place.show) return null
  return (
    // eslint-disable-next-line @next/next/no-img-element -- static 512 px WebP, no optimizer (VPS hosting)
    <img
      src={optimizedSrc(place.image.src, 640)}
      alt={place.image.alt}
      width={144}
      height={144}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      className={cn(
        'mv-hien size-20 shrink-0 object-contain sm:size-28 lg:size-36',
        onDark && 'rounded-full bg-white/90 p-1.5 shadow-soft-lg',
        className,
      )}
    />
  )
}
