import { optimizedSrc } from '@/lib/media/optimized-image'
import { cn } from '@/lib/utils'

/** Where each cut-out sits. Phones and tablets: two small ones, the rest hidden so nothing crowds the text. */
const SPOTS = {
  /** Bottom right of the header photo, reaching a little into the block below (parent: a relative box around the header). */
  operaHouse: 'right-2 -bottom-10 z-10 w-36 md:right-6 md:w-44 lg:right-[max(1rem,calc((100vw-1200px)/2))] lg:-bottom-14 lg:w-64 xl:w-96',
  kiepBacGate: 'top-6 right-[max(1rem,calc((100vw-1200px)/2))] hidden w-36 lg:block xl:w-60',
  flamboyant: '-top-6 -left-8 w-28 md:-left-6 md:w-36 lg:w-44 xl:left-[max(0rem,calc((100vw-1360px)/2))] xl:w-64',
  crabNoodle: 'top-8 right-[max(1rem,calc((100vw-1200px)/2))] hidden w-36 lg:block xl:w-52',
  /** Sits on the top edge of the services card (one column below lg, so hidden there). */
  langur: '-top-20 right-[max(2.5rem,calc((100vw-1200px)/2+2rem))] hidden w-40 lg:block',
} as const

/**
 * A 3D cut-out in the corner of a section (owner 29/12/2026). Decoration only:
 * never takes a click, skipped by screen readers, nothing at all while its box
 * in Admin → Nội dung trang → Khám phá Hải Phòng is empty.
 */
export function HaiPhongDecor({ image, spot }: { image?: { src: string }; spot: keyof typeof SPOTS }) {
  if (!image) return null
  const floats = spot === 'flamboyant'
  return (
    <div aria-hidden data-decor={spot} className={cn('pointer-events-none absolute select-none', SPOTS[spot], floats && 'animate-float [animation-duration:9s]')}>
      {/* eslint-disable-next-line @next/next/no-img-element -- transparent cut-out, resized by optimizedSrc */}
      <img src={optimizedSrc(image.src, 828)} alt="" width={400} height={400} loading="lazy" decoding="async" className={cn('h-auto w-full object-contain', floats && '-rotate-12')} />
    </div>
  )
}
