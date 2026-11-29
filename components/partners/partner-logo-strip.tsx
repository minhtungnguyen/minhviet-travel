import { getPartners } from '@/lib/partners/get-partners'
import { groupByCategory, homepagePartners, sortPartners, type PartnerCategory } from '@/lib/partners/partners'
import { PartnerLogo } from '@/components/partners/partner-logo'
import { cn } from '@/lib/utils'

/**
 * Partner logos from Admin → Đối tác. On phones the row scrolls sideways
 * (swipe, snap per logo); from tablet up it wraps into a grid. No
 * auto-scrolling marquee, so nothing moves for reduced-motion users.
 */
export async function PartnerLogoStrip({
  categories,
  homeOnly,
  className,
  label = 'Đối tác của Minh Việt Travel',
}: {
  /** Only these categories (e.g. ['AIRLINE'] on the flight page). */
  categories?: PartnerCategory[]
  /** Only partners ticked "Hiện ở Trang chủ", interleaved by category. */
  homeOnly?: boolean
  className?: string
  label?: string
}) {
  const all = await getPartners()
  const filtered = categories ? all.filter((p) => categories.includes(p.category)) : all
  const list = homeOnly ? homepagePartners(filtered) : sortPartners(filtered)
  if (list.length === 0) return null
  return (
    <ul
      aria-label={label}
      className={cn(
        '-mx-4 flex snap-x snap-mandatory gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0 lg:grid-cols-6 [&::-webkit-scrollbar]:hidden',
        className,
      )}
    >
      {list.map((partner) => (
        <li key={partner.id} className="w-36 shrink-0 snap-start sm:w-auto">
          <PartnerLogo partner={partner} className="border border-transparent bg-white/60 hover:border-mv-border-soft hover:bg-white" />
        </li>
      ))}
    </ul>
  )
}

/** About page: one row per category. */
export async function PartnerLogoGroups({ className }: { className?: string }) {
  const groups = groupByCategory(await getPartners())
  return (
    <div className={cn('divide-y divide-border', className)}>
      {groups.map((group) => (
        <div key={group.category} className="grid gap-4 py-8 lg:grid-cols-[220px_1fr] lg:items-center">
          <p className="eyebrow text-[11px] font-semibold text-primary">{group.label}</p>
          <ul aria-label={group.label} className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0 lg:grid-cols-5 [&::-webkit-scrollbar]:hidden">
            {group.partners.map((partner) => (
              <li key={partner.id} className="w-36 shrink-0 snap-start sm:w-auto">
                <PartnerLogo partner={partner} className="bg-white" />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}
