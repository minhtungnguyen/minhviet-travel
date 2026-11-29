import { getBannersFor } from '@/lib/promo/get-promo-banners'
import type { PromoPlacement } from '@/lib/promo/promo-banners'
import { PromoBannerRotator } from '@/components/promo/promo-banner-view'
import { cn } from '@/lib/utils'

/**
 * A banner frame built into a page. Renders nothing until staff publish a
 * banner for this placement in Admin → Banner quảng cáo, so pages look
 * exactly as before when no campaign is running.
 */
export async function PromoSlot({
  placement,
  path,
  className,
  bare,
}: {
  placement: PromoPlacement
  /** Current page path, for banners limited to some pages. */
  path?: string
  className?: string
  /** No section/container wrapper (for sidebars and article columns). */
  bare?: boolean
}) {
  const banners = await getBannersFor(placement, path)
  if (banners.length === 0) return null
  if (bare) return <PromoBannerRotator banners={banners} className={className} />
  return (
    <section aria-label="Banner quảng cáo" className={cn('bg-background py-6 lg:py-8', className)}>
      <div className="container-mv">
        <PromoBannerRotator banners={banners} />
      </div>
    </section>
  )
}
