import type { GroupTourPageContent } from '@/lib/group-tours/cms-content'
import type { GroupTour } from '@/modules/group-tours/schemas/group-tour.schema'
import type { PickupArea, PickupKind, PickupPlace, TourPickup } from '@/lib/group-tour-pickups/schema'
import { slugify } from '@/lib/group-tours/slugify'

/**
 * Điểm đón as customers see them: tour page, card, filters, hold form and the
 * PDF programme all read these helpers, so one point never shows two different
 * times or prices. Pure (no database, no clock). Words come from the CMS
 * section `pickup`; anything not confirmed yet says "Liên hệ Minh Việt Travel".
 */

export type PickupText = GroupTourPageContent['pickup']

export type PublicPickup = Omit<TourPickup, 'tourId' | 'areaId' | 'placeId'> & {
  area: { name: string; slug: string; position: number }
  place?: { name: string; address?: string; mapUrl?: string }
}
export type WithPickups = { pickups?: PublicPickup[] }

/** Joins points with the catalogue. A hidden area hides its points; a hidden place leaves the point without a place. */
export function toPublicPickups(points: TourPickup[], areas: PickupArea[], places: PickupPlace[]): PublicPickup[] {
  const areaById = new Map(areas.filter((a) => a.isActive).map((a) => [a.id, a]))
  const placeById = new Map(places.filter((p) => p.isActive).map((p) => [p.id, p]))
  return points.flatMap((point) => {
    const { tourId, areaId, placeId, ...rest } = point
    void tourId
    const area = areaById.get(areaId)
    if (!area) return []
    const place = placeId ? placeById.get(placeId) : undefined
    return [
      {
        ...rest,
        area: { name: area.name, slug: area.slug, position: area.position },
        ...(place && { place: { name: place.name, address: place.address, mapUrl: place.mapUrl } }),
      },
    ]
  })
}

const PICKUP_OPTION = /^\s*(khách\s+)?(đón tại|tự đến)/iu

/**
 * Before pickup points existed, some tours listed them as price options
 * ("Tự đến cảng: 600.000đ"). Once the points carry the discount, those lines
 * would subtract it twice, so they leave the price list; the first priced one
 * becomes the standard price. "Giá từ" therefore never uses the discounted price.
 */
export function withPickups<T extends GroupTour>(tour: T, pickups: PublicPickup[]): T & WithPickups {
  if (!pickups.length) return tour
  const adjusted = pickups.some((p) => p.adjustType === 'SURCHARGE' || p.adjustType === 'DISCOUNT')
  const isPickup = (label: string) => PICKUP_OPTION.test(label.normalize('NFC'))
  if (!adjusted || !tour.priceOptions.some((o) => isPickup(o.label))) return { ...tour, pickups }

  const priced = tour.priceOptions.filter((o) => o.priceAdult)
  const rec = tour.recurrence
  const standard = priced[0]
  // Priced lines only leave when their price has somewhere to go.
  if (standard && priced.every((o) => isPickup(o.label)) && rec) {
    return {
      ...tour,
      pickups,
      priceOptions: tour.priceOptions.filter((o) => !isPickup(o.label)),
      recurrence: {
        ...rec,
        priceAdult: rec.priceAdult ?? standard.priceAdult,
        priceChildNote: rec.priceChildNote ?? standard.note?.replace(/^\s*trẻ em\s*/iu, ''),
      },
    }
  }
  return { ...tour, pickups, priceOptions: tour.priceOptions.filter((o) => o.priceAdult || !isPickup(o.label)) }
}

// Words --------------------------------------------------------------------------

const vnd = (n: number) => `${n.toLocaleString('vi-VN')}đ`
const fill = (template: string, values: Record<string, string>) => template.replace(/\{(\w+)\}/g, (all, key: string) => values[key] ?? all)
export const fillPickupText = fill

export const isUnclearTime = (p: PublicPickup) => p.timeMode === 'CONTACT'
export const isUnclearPrice = (p: PublicPickup) => p.adjustType === 'CONTACT'
const needsNoPlace = (kind: PickupKind) => kind === 'HOTEL' || kind === 'CUSTOM'
export const isUnclearPlace = (p: PublicPickup) => !p.place && !needsNoPlace(p.kind)
export const needsContact = (p: PublicPickup) => isUnclearTime(p) || isUnclearPrice(p) || isUnclearPlace(p)

export function pickupPlaceLine(p: PublicPickup, t: PickupText): string {
  if (p.place) return [p.place.name, p.place.address && `(${p.place.address})`].filter(Boolean).join(' ')
  if (p.kind === 'HOTEL') return t.placeHotel
  if (p.kind === 'CUSTOM') return t.placeCustom
  if (p.kind === 'ROUTE') return t.placeRoute
  return `${t.placeLabel}: ${t.contact}`
}

export function pickupTimeLine(p: PublicPickup, t: PickupText): string {
  if (p.timeMode === 'CONTACT') return t.contact
  if (p.timeMode === 'TICKET') return p.kind === 'AIRPORT' ? t.timeFlight : p.kind === 'STATION' ? t.timeStation : t.timeTicket
  const clock = `${p.time}${p.timeTo ? ` – ${p.timeTo}` : ''}${p.dayOffset === -1 ? ` ${t.nightBefore}` : ''}`
  return p.timeMode === 'APPROX' ? `${t.timeApprox} ${clock}` : clock
}

/** "Giá chuẩn" only means something when another point costs more or less. */
export const hasPriceDifference = (list: PublicPickup[]) => list.some((p) => p.adjustType !== 'NONE')

export function pickupPriceLine(p: PublicPickup, t: PickupText, comparing: boolean): string {
  if (p.adjustType === 'CONTACT') return t.contact
  if (p.adjustType === 'NONE') return comparing ? t.standardPrice : t.includedPrice
  return `${p.adjustType === 'SURCHARGE' ? t.surcharge : t.discount} ${vnd(p.amountAdult ?? 0)}/${p.adjustUnit === 'PER_GROUP' ? t.perGroup : t.perGuest}`
}

/** Short name in the "Điểm đón" box of the hold form. */
export const pickupOptionLabel = (p: PublicPickup, t: PickupText): string =>
  [p.routeLabel, p.area.name, isUnclearPlace(p) ? t.kinds[p.kind] : (p.place?.name ?? pickupPlaceLine(p, t))].filter(Boolean).join(', ')

/** One line for the hold form, email, Telegram and Yêu cầu tư vấn. */
export function pickupLeadLabel(p: PublicPickup, t: PickupText, comparing: boolean): string {
  return [
    p.routeLabel,
    p.area.name,
    isUnclearPlace(p) ? t.kinds[p.kind] : pickupPlaceLine(p, t),
    `${t.timeLabel}: ${pickupTimeLine(p, t)}`,
    comparing && `${t.priceLabel}: ${pickupPriceLine(p, t, comparing)}`,
  ]
    .filter(Boolean)
    .join(', ')
}

/** Separate buses (Bái Đính: xe từ Hải Phòng / xe từ Hà Nội) are listed one after the other, not as one route. */
export function groupByRoute(list: PublicPickup[]): { label?: string; points: PublicPickup[] }[] {
  const groups: { label?: string; points: PublicPickup[] }[] = []
  for (const p of list) {
    const group = groups.find((g) => g.label === p.routeLabel)
    if (group) group.points.push(p)
    else groups.push({ label: p.routeLabel, points: [p] })
  }
  return groups
}

// Price --------------------------------------------------------------------------

export type GuestPrices = { adult?: number; child?: number; childNote?: string; infant?: number; infantNote?: string }
export type PriceRow = { base?: number; note?: string; delta: number; total?: number }

/** Per-guest price at a point. Blank child = same as adult, blank infant = 0. A group amount changes no per-guest price. */
export function priceAtPickup(base: GuestPrices, p: PublicPickup): { adult: PriceRow; child: PriceRow; infant: PriceRow; groupDelta: number } {
  const sign = p.adjustType === 'SURCHARGE' ? 1 : p.adjustType === 'DISCOUNT' ? -1 : 0
  const perGuest = p.adjustUnit === 'PER_GUEST' ? sign : 0
  const adult = p.amountAdult ?? 0
  const row = (price: number | undefined, amount: number, note?: string): PriceRow => {
    const delta = perGuest * amount
    return { base: price, note, delta: delta || 0, total: price === undefined ? undefined : Math.max(0, price + delta) }
  }
  return {
    adult: row(base.adult, adult),
    child: row(base.child, p.amountChild ?? adult, base.childNote),
    infant: row(base.infant, p.amountInfant ?? 0, base.infantNote),
    groupDelta: p.adjustUnit === 'PER_GROUP' ? sign * adult : 0,
  }
}

// Listing ------------------------------------------------------------------------

export type CardPickupArea = { name: string; slug: string; position: number; clear: boolean }

/**
 * Areas on a card and in the filter "Đón khách tại", in route order. A tour
 * without points keeps its old "Khởi hành từ" cities, so it never drops out
 * of the filter.
 */
export function cardPickupAreas(tour: WithPickups & { departureCities: string[] }): CardPickupArea[] {
  if (!tour.pickups?.length) {
    return tour.departureCities.map((name) => ({ name, slug: slugify(name.replace(/^\s*TP\.?\s*/i, '')), position: 1000, clear: true }))
  }
  const areas = new Map<string, CardPickupArea>()
  for (const p of tour.pickups) {
    const clear = !(isUnclearPlace(p) && isUnclearTime(p))
    const known = areas.get(p.area.slug)
    if (known) known.clear ||= clear
    else areas.set(p.area.slug, { ...p.area, clear })
  }
  return [...areas.values()]
}
