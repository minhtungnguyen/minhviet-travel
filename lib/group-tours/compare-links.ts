import { GROUP_TOUR_PATHS } from '@/lib/group-tours/derive'
import type { GroupTourMarket } from '@/modules/group-tours/schemas/group-tour.schema'

/** Most tours side by side in one table (desktop columns / phone cards). */
export const COMPARE_MAX = 4
export const COMPARE_MIN = 2

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** /tour-ghep-quoc-te/so-sanh?tour=a,b — the free "So sánh" page (bước D1). */
export function comparePageHref(market: GroupTourMarket, slugs: string[]): string {
  return `${GROUP_TOUR_PATHS[market]}/so-sanh?tour=${slugs.slice(0, COMPARE_MAX).join(',')}`
}

/** Read `?tour=` safely: valid slugs only, no repeats, at most COMPARE_MAX. */
export function parseCompareParam(value: string | string[] | undefined): string[] {
  const raw = (Array.isArray(value) ? value.join(',') : (value ?? '')).split(',')
  const slugs = raw.map((s) => s.trim().toLowerCase()).filter((s) => s.length <= 120 && SLUG.test(s))
  return [...new Set(slugs)].slice(0, COMPARE_MAX)
}
