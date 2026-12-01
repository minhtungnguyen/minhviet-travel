import type { ShowroomArea, ShowroomItem } from '@/modules/showroom/schemas/showroom.schema'
import type { ShowroomAreaGroup } from '@/lib/showroom/showroom-repository'

/**
 * Brief item 15: /cruises shows two groups, "Du thuyền biển & vịnh" and
 * "Du thuyền sông". The group is stored in the area's `region` column (the
 * same column hotels use for Miền Bắc / Miền Trung / ...), so adding a new
 * river or bay later is one area in Admin → Showroom, no code or schema
 * change. Areas created before item 15 have no region and count as sea.
 */
export const CRUISE_REGION_SEA = 'Biển & vịnh'
export const CRUISE_REGION_RIVER = 'Sông'
export const CRUISE_REGIONS = [CRUISE_REGION_SEA, CRUISE_REGION_RIVER] as const

export type CruiseGroupKey = 'SEA' | 'RIVER'

export function cruiseGroupOf(area: Pick<ShowroomArea, 'region'>): CruiseGroupKey {
  return area.region?.trim().toLowerCase() === CRUISE_REGION_RIVER.toLowerCase() ? 'RIVER' : 'SEA'
}

const byFeaturedThenPosition = (a: ShowroomItem, b: ShowroomItem) =>
  Number(b.isFeatured) - Number(a.isFeatured) || a.position - b.position || a.name.localeCompare(b.name, 'vi')

export interface CruiseGroups {
  /** Bays and sea areas that have at least one published ship (empty ones stay hidden, as before). */
  sea: ShowroomAreaGroup[]
  /**
   * Every active river route, even with no ship yet: the brief asks for the
   * three river experiences to be listed now and the ships added once
   * Minh Việt confirms them. An empty route shows a "Nhận tư vấn" card.
   */
  river: ShowroomAreaGroup[]
}

export function groupCruises(areas: ShowroomArea[], items: ShowroomItem[]): CruiseGroups {
  const groups = [...areas]
    .sort((a, b) => a.position - b.position)
    .map((area) => ({ area, items: items.filter((item) => item.areaId === area.id).sort(byFeaturedThenPosition) }))
  return {
    sea: groups.filter((group) => cruiseGroupOf(group.area) === 'SEA' && group.items.length > 0),
    river: groups.filter((group) => cruiseGroupOf(group.area) === 'RIVER'),
  }
}
