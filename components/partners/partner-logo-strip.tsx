import { getPartners } from '@/lib/partners/get-partners'
import type { CSSProperties } from 'react'
import { fullRowGrid, groupByCategory, homepagePartners, logosFirst, sortPartners, type PartnerCategory } from '@/lib/partners/partners'
import { PartnerLogo } from '@/components/partners/partner-logo'
import { cn } from '@/lib/utils'

export type PartnerGridLayout = {
  phoneColumns: number
  phoneRows: number
  tabletColumns: number
  tabletRows: number
  desktopColumns: number
  desktopRows: number
}

const DEFAULT_LAYOUT: PartnerGridLayout = { phoneColumns: 3, phoneRows: 3, tabletColumns: 4, tabletRows: 3, desktopColumns: 6, desktopRows: 2 }

/**
 * Partner logos from Admin → Đối tác as a grid that only ever shows whole
 * rows (brief item 05 + owner's note 30/11/2026): with 5 per row, 11 logos
 * show 10, never a lonely 11th on its own row. Worked out separately for
 * phone (< 640px), tablet (640–1023px) and desktop (≥ 1024px), so each
 * screen size hides its own leftovers. Pure CSS, nothing moves.
 */
export async function PartnerLogoStrip({
  categories,
  homeOnly,
  layout = DEFAULT_LAYOUT,
  className,
  label = 'Đối tác của Minh Việt Travel',
}: {
  /** Only these categories (e.g. ['AIRLINE'] on the flight page). */
  categories?: PartnerCategory[]
  /** Only partners ticked "Hiện ở Trang chủ", interleaved by category. */
  homeOnly?: boolean
  layout?: PartnerGridLayout
  className?: string
  label?: string
}) {
  const all = await getPartners()
  const filtered = categories ? all.filter((p) => categories.includes(p.category)) : all
  const list = logosFirst(homeOnly ? homepagePartners(filtered) : sortPartners(filtered))
  const phone = fullRowGrid(list.length, layout.phoneColumns, layout.phoneRows)
  const tablet = fullRowGrid(list.length, layout.tabletColumns, layout.tabletRows)
  const desktop = fullRowGrid(list.length, layout.desktopColumns, layout.desktopRows)
  const shown = list.slice(0, Math.max(phone.visible, tablet.visible, desktop.visible))
  if (shown.length === 0) return null
  const vars = { '--cols-phone': phone.columns, '--cols-tablet': tablet.columns, '--cols-desktop': desktop.columns } as CSSProperties
  return (
    <ul
      aria-label={label}
      style={vars}
      className={cn(
        'grid grid-cols-[repeat(var(--cols-phone),minmax(0,1fr))] gap-2.5 sm:grid-cols-[repeat(var(--cols-tablet),minmax(0,1fr))] sm:gap-3 lg:grid-cols-[repeat(var(--cols-desktop),minmax(0,1fr))] lg:gap-4',
        className,
      )}
    >
      {shown.map((partner, i) => (
        <li
          key={partner.id}
          className={cn(i >= phone.visible && 'max-sm:hidden', i >= tablet.visible && 'sm:max-lg:hidden', i >= desktop.visible && 'lg:hidden')}
        >
          <PartnerLogo
            partner={partner}
            className="h-16 border border-mv-border-soft bg-white px-2.5 shadow-[0_1px_2px_rgba(15,35,70,0.04)] transition hover:-translate-y-0.5 hover:border-mv-journey-blue/30 hover:shadow-md sm:h-20 lg:h-24"
          />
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
