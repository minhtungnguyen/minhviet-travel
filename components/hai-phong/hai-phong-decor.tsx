import type { HaiPhongDecorSlot } from '@/lib/hai-phong/hai-phong-content'
import { optimizedSrc } from '@/lib/media/optimized-image'
import { cn } from '@/lib/utils'

/** Where each cut-out sits. Phones and tablets: two small ones, the rest hidden so nothing crowds the text. */
const SPOTS = {
  /** Bottom right of the header photo, reaching a little into the block below (parent: a relative box around the header). */
  hero: 'right-2 -bottom-10 z-10 w-36 origin-bottom-right md:right-6 md:w-44 lg:right-[max(1rem,calc((100vw-1200px)/2))] lg:-bottom-10 lg:w-64 xl:w-96',
  routes: 'top-6 right-[max(1rem,calc((100vw-1200px)/2))] hidden w-36 origin-top-right lg:block xl:w-60',
  journeys: '-top-6 -left-8 w-28 origin-top-left md:-left-6 md:w-36 lg:w-44 xl:left-[max(0rem,calc((100vw-1360px)/2))] xl:w-64',
  news: 'top-8 right-[max(1rem,calc((100vw-1200px)/2))] hidden w-36 origin-top-right lg:block xl:w-52',
  /** Sits on the top edge of the services card whatever its height (one column below lg, so hidden there). */
  business: 'bottom-[calc(100%-0.75rem)] right-8 hidden w-32 origin-bottom lg:block xl:w-36',
} as const

/** "Lớn" only grows where there is room beside the text. */
const SIZES = { small: 'scale-75', medium: '', large: 'xl:scale-115' } as const

/**
 * A 3D cut-out in the corner of a section (owner 29/12/2026). Decoration only:
 * never takes a click, skipped by screen readers. Picture, on/off, size, tilt
 * and movement: Admin → Nội dung trang → Khám phá Hải Phòng → "Hình 3D trang
 * trí". Nothing at all while its box is empty.
 */
export function HaiPhongDecor({ slot, spot }: { slot?: HaiPhongDecorSlot; spot: keyof typeof SPOTS }) {
  if (!slot?.show || !slot.image) return null
  return (
    <div aria-hidden data-decor={spot} className={cn('pointer-events-none absolute select-none', SPOTS[spot], SIZES[slot.size])}>
      <div className={cn(slot.float && 'animate-float [animation-duration:9s]')}>
        {/* eslint-disable-next-line @next/next/no-img-element -- transparent cut-out, resized by optimizedSrc */}
        <img
          src={optimizedSrc(slot.image.src, 828)}
          alt=""
          width={400}
          height={400}
          loading="lazy"
          decoding="async"
          className="h-auto w-full object-contain"
          style={slot.tilt ? { transform: `rotate(${slot.tilt}deg)` } : undefined}
        />
      </div>
    </div>
  )
}
