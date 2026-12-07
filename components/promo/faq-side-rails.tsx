import { getLiveBanners } from '@/lib/promo/get-promo-banners'
import { selectBanners, type PromoBanner } from '@/lib/promo/promo-banners'
import { PromoBannerRotator } from '@/components/promo/promo-banner-view'
import { cn } from '@/lib/utils'

/**
 * Wraps a Q&A block and hangs tall banners in the empty space beside it,
 * like standees placed next to an information desk: they stand outside the
 * walkway (absolute, so the Q&A never moves), follow the visitor while they
 * read (sticky), and stop where the desk ends.
 *
 * - Banners come from Admin → Banner quảng cáo, placements FAQ_SIDE_LEFT /
 *   FAQ_SIDE_RIGHT, optionally limited to some pages.
 * - Only on screens ≥1280px (xl). Below that the rails are display:none, so
 *   their lazy images are never downloaded and no view is counted.
 * - No banner live → renders just the wrapper, the page looks as before.
 *
 * `className` must carry the Q&A box's own sizing (e.g. "mx-auto max-w-3xl"),
 * because the rails are positioned against this box.
 */
export async function FaqSideRails({
  path,
  className,
  rightOnly,
  children,
}: {
  /** Current page path, for banners limited to some pages. */
  path: string
  className?: string
  /** Q&A is left-aligned (MICE, Tour thiết kế): only the right side is free. */
  rightOnly?: boolean
  children: React.ReactNode
}) {
  const all = await getLiveBanners()
  const left = rightOnly ? [] : selectBanners(all, 'FAQ_SIDE_LEFT', path)
  const right = selectBanners(all, 'FAQ_SIDE_RIGHT', path)
  const hasRails = left.length > 0 || right.length > 0

  return (
    <div
      className={cn(
        hasRails && 'relative',
        // A short Q&A still leaves room for the whole banner (tall image ≈ 2 × its width) on wide screens.
        hasRails && (rightOnly ? 'xl:min-h-[600px]' : 'xl:min-h-[calc(min(300px,calc((100vw-48rem)/2-3.5rem))*2)]'),
        className,
      )}
    >
      {/* Rails first: in a space-y list an absolute first child changes nothing. */}
      {left.length > 0 && <Rail side="left" banners={left} />}
      {right.length > 0 && <Rail side="right" banners={right} wide={rightOnly} />}
      {children}
    </div>
  )
}

function Rail({ side, banners, wide }: { side: 'left' | 'right'; banners: PromoBanner[]; wide?: boolean }) {
  return (
    <aside
      aria-label="Quảng cáo"
      className={cn(
        'absolute inset-y-0 hidden overflow-clip xl:block',
        side === 'left' ? 'right-full mr-6' : 'left-full ml-6',
        // Centred 48rem Q&A: half of what is left of the screen, minus a gap and an edge margin.
        wide ? 'w-[300px]' : 'w-[min(300px,calc((100vw-48rem)/2-3.5rem))]',
      )}
    >
      <div className="sticky top-48">
        <PromoBannerRotator banners={banners} natural />
      </div>
    </aside>
  )
}
