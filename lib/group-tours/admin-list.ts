import { firstParam, isIsoDate, listHref, matchesWords, pageParam, pickParam, slugText, type ListQuery, type RawParams } from '@/lib/admin-list/core'
import { addDays, nextDepartureDate, recurrenceRunsOn, recurringDates, tourPriceFrom, upcomingDepartures } from '@/lib/group-tours/derive'
import { GALLERY_MIN } from '@/lib/group-tours/gallery-rules'
import { anyTourCode, mvTourCode } from '@/lib/group-tours/tour-code'
import type { GroupTour, GroupTourDeparture, GroupTourMarket, GroupTourPriceOption, GroupTourRecurrence } from '@/modules/group-tours/schemas/group-tour.schema'

/**
 * Admin → Tour ghép: search, filters, numbers and order (design 27/12/2026).
 * The page reads one light row per tour (no itinerary, no policy texts) and
 * these pure functions do the rest, so 1.000 tours answer at once and price
 * and dates follow the same rules as the website.
 *
 * Address: /admin/tour-ghep?market=DOMESTIC&q=ha+giang&noi=trung-quoc&ncc=<id>
 *   &di=7|30|khoang&tu=2027-01-01&den=2027-01-31&tt=hien|nhap|an
 *   &thieu=diem-don|gia|anh|ncc|lich&sap=gia-tang|gia-giam|moi&trang=2
 */
export const TOUR_LIST_PATH = '/admin/tour-ghep'

/** What the list needs of a tour. */
export interface TourListRow {
  id: string
  market: GroupTourMarket
  status: GroupTour['status']
  slug: string
  name: string
  route?: string
  code?: string
  internalCode?: string
  durationDays: number
  durationNights: number
  region: string
  countries: string[]
  destinations: string[]
  departureCities: string[]
  carrier?: string
  recurrence?: GroupTourRecurrence
  priceOptions: GroupTourPriceOption[]
  /** From today on. */
  departures: Pick<GroupTourDeparture, 'departureDate' | 'priceAdult' | 'status'>[]
  supplierId?: string
  internalNote?: string
  isFeatured: boolean
  position: number
  updatedAt: string
  cover?: string
  /** Counted up to GALLERY_MIN. */
  photos: number
  pickupAreas: string[]
  pickupTotal: number
  pickupIncomplete: number
}

export const TOUR_GAPS = ['diem-don', 'gia', 'anh', 'ncc', 'lich'] as const
export type TourGap = (typeof TOUR_GAPS)[number]
export const TOUR_GAP_LABEL: Record<TourGap, string> = {
  'diem-don': 'Thiếu điểm đón',
  gia: 'Thiếu giá',
  anh: `Thiếu ảnh (dưới ${GALLERY_MIN})`,
  ncc: 'Chưa gắn nhà cung cấp',
  lich: 'Hết lịch khởi hành',
}

const STATUSES = { hien: 'PUBLISHED', nhap: 'DRAFT', an: 'ARCHIVED' } as const
export type TourSort = 'gia-tang' | 'gia-giam' | 'moi'

export interface TourListFilters {
  market: GroupTourMarket
  q: string
  place?: string
  supplier?: string
  when?: '7' | '30' | 'khoang'
  from?: string
  to?: string
  status?: keyof typeof STATUSES
  gap?: TourGap
  /** undefined = nearest departure first. */
  sort?: TourSort
  page: number
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

/** Unknown or malformed values are dropped. */
export function parseTourListFilters(params: RawParams): TourListFilters {
  const when = pickParam(firstParam(params.di), ['7', '30', 'khoang'] as const)
  const supplier = firstParam(params.ncc)
  const date = (value: RawParams[string]) => (when === 'khoang' && isIsoDate(firstParam(value)) ? firstParam(value) : undefined)
  return {
    market: firstParam(params.market) === 'DOMESTIC' ? 'DOMESTIC' : 'INTERNATIONAL',
    q: firstParam(params.q).slice(0, 80),
    place: slugText(firstParam(params.noi)).slice(0, 80) || undefined,
    supplier: UUID.test(supplier) ? supplier.toLowerCase() : undefined,
    when,
    from: date(params.tu),
    to: date(params.den),
    status: pickParam(firstParam(params.tt), ['hien', 'nhap', 'an'] as const),
    gap: pickParam(firstParam(params.thieu), TOUR_GAPS),
    sort: pickParam(firstParam(params.sap), ['gia-tang', 'gia-giam', 'moi'] as const),
    page: pageParam(params.trang),
  }
}

/** Back to the address, defaults left out. `market` is always there. */
export function tourListQuery(f: TourListFilters): ListQuery {
  return {
    market: f.market,
    q: f.q || undefined,
    noi: f.place,
    ncc: f.supplier,
    di: f.when,
    tu: f.from,
    den: f.to,
    tt: f.status,
    thieu: f.gap,
    sap: f.sort,
    trang: f.page > 1 ? String(f.page) : undefined,
  }
}

/** Where "Danh sách tour ghép" on the edit page goes: the list the person came from (`ve`), else the tour's market. */
export function tourListBackHref(ve: string | string[] | undefined, market: GroupTourMarket): string {
  const text = firstParam(ve)
  const query = text ? tourListQuery(parseTourListFilters(Object.fromEntries(new URLSearchParams(text)))) : { market }
  return listHref(TOUR_LIST_PATH, query, { trang: query.trang })
}

/**
 * Countries (quốc tế) or destinations (trong nước) of a tour. Việt Nam itself
 * says nothing in either list; a tour with nothing else goes by its region.
 * Country names need no tidying: the database keeps them as in Danh mục nước.
 */
export function placesOfRow(row: Pick<TourListRow, 'countries' | 'region'>): string[] {
  const places = [...new Set(row.countries.map((name) => name.trim()))].filter((name) => name && name !== 'Việt Nam')
  return places.length ? places : [row.region]
}

// One tour, worked out for today ------------------------------------------------------

export interface TourListItem extends TourListRow {
  displayCode?: string
  places: string[]
  upcoming: number
  next?: string
  priceFrom?: number
  gaps: TourGap[]
}

export function toTourListItem(row: TourListRow, today: string): TourListItem {
  const upcoming = upcomingDepartures(row.departures as GroupTourDeparture[], today)
  const next = nextDepartureDate(upcoming, row.recurrence, today) ?? upcoming[0]?.departureDate
  const priceFrom = tourPriceFrom(upcoming, row.recurrence, row.priceOptions)
  const gaps: TourGap[] = []
  if (row.pickupTotal === 0 || row.pickupIncomplete > 0) gaps.push('diem-don')
  if (priceFrom === undefined) gaps.push('gia')
  if (row.photos < GALLERY_MIN) gaps.push('anh')
  if (!row.supplierId) gaps.push('ncc')
  if (!next) gaps.push('lich')
  return { ...row, displayCode: anyTourCode(row), places: placesOfRow(row), upcoming: upcoming.length, next, priceFrom, gaps }
}

/** The first day in the range the tour leaves on, if any. An open end is left open. */
export function firstDepartureBetween(item: Pick<TourListItem, 'departures' | 'recurrence'>, today: string, from?: string, to?: string): string | undefined {
  const start = from && from > today ? from : today
  const dates = item.departures.filter((d) => d.status !== 'CANCELLED').map((d) => d.departureDate)
  const rec = item.recurrence
  if (rec) {
    // A weekly pattern repeats within 7 days, counted from the first day it can run.
    const first = rec.startDate && rec.startDate > start ? rec.startDate : start
    dates.push(...recurringDates(rec, first, 6).filter((date) => recurrenceRunsOn(rec, date)))
  }
  return dates.filter((date) => date >= start && (!to || date <= to)).sort()[0]
}

const matchesQuery = (t: TourListItem, q: string) =>
  matchesWords([t.name, t.route, mvTourCode(t), t.code, t.carrier, t.region, ...t.places, ...t.countries, ...t.destinations, ...t.departureCities, ...t.pickupAreas], q)

/** With a date range, `next` becomes the first departure inside it, so the row shows (and sorts by) the day that matched. */
export function filterTourList(items: TourListItem[], f: TourListFilters, today: string): TourListItem[] {
  const days = f.when === '7' ? 7 : f.when === '30' ? 30 : undefined
  const [from, to] = days ? [today, addDays(today, days)] : [f.from, f.to]
  const found = items.filter(
    (t) =>
      t.market === f.market &&
      (!f.status || t.status === STATUSES[f.status]) &&
      // "Còn thiếu" is a to-do list: hidden tours are left out unless asked for.
      (!f.gap || (t.gaps.includes(f.gap) && (f.status !== undefined || t.status !== 'ARCHIVED'))) &&
      (!f.supplier || t.supplierId === f.supplier) &&
      (!f.place || t.places.some((p) => slugText(p) === f.place)) &&
      matchesQuery(t, f.q),
  )
  if (!from && !to) return found
  return found.flatMap((t) => {
    const next = firstDepartureBetween(t, today, from, to)
    return next ? [{ ...t, next }] : []
  })
}

export function sortTourList(items: TourListItem[], sort?: TourSort): TourListItem[] {
  const byDate = (a: TourListItem, b: TourListItem) => (a.next ?? '9999').localeCompare(b.next ?? '9999') || a.position - b.position || a.id.localeCompare(b.id)
  // Tours without a price always come last.
  const byPrice = (sign: 1 | -1) => (a: TourListItem, b: TourListItem) =>
    a.priceFrom === undefined || b.priceFrom === undefined ? Number(a.priceFrom === undefined) - Number(b.priceFrom === undefined) || byDate(a, b) : sign * (a.priceFrom - b.priceFrom) || byDate(a, b)
  const order = sort === 'gia-tang' ? byPrice(1) : sort === 'gia-giam' ? byPrice(-1) : sort === 'moi' ? (a: TourListItem, b: TourListItem) => b.updatedAt.localeCompare(a.updatedAt) || byDate(a, b) : byDate
  return [...items].sort(order)
}

/** The numbers above the list: the whole market, whatever is filtered below. Each equals what its link shows. */
export function tourListStats(items: TourListItem[], market: GroupTourMarket) {
  const mine = items.filter((t) => t.market === market)
  const live = mine.filter((t) => t.status !== 'ARCHIVED')
  return {
    total: mine.length,
    published: mine.filter((t) => t.status === 'PUBLISHED').length,
    gaps: Object.fromEntries(TOUR_GAPS.map((gap) => [gap, live.filter((t) => t.gaps.includes(gap)).length])) as Record<TourGap, number>,
  }
}

/** Place buttons, biggest first, counted under the other filters in use so each number is what a press shows. */
export function placeCounts(items: TourListItem[], f: TourListFilters, today: string) {
  const rest = filterTourList(items, { ...f, place: undefined }, today)
  const counts = new Map<string, { value: string; label: string; count: number }>()
  for (const label of rest.flatMap((t) => t.places)) {
    const value = slugText(label)
    const entry = counts.get(value) ?? { value, label, count: 0 }
    entry.count += 1
    counts.set(value, entry)
  }
  // A chosen place that no longer matches anything keeps its button, so it can be switched off.
  if (f.place && !counts.has(f.place)) counts.set(f.place, { value: f.place, label: items.flatMap((t) => t.places).find((p) => slugText(p) === f.place) ?? f.place, count: 0 })
  return { total: rest.length, places: [...counts.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'vi')) }
}
