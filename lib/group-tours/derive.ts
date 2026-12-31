import { mvTourCode } from '@/lib/group-tours/tour-code'
import type {
  DepartureStatus,
  GroupTour,
  GroupTourDeparture,
  GroupTourMarket,
  GroupTourPriceOption,
  GroupTourRecurrence,
  TransportMode,
} from '@/modules/group-tours/schemas/group-tour.schema'
import type { WithSeatAsks } from '@/lib/supplier-sheets/seats'
import { GROUP_TOUR_ASK_LABELS, GROUP_TOUR_GIFT_LABELS, GROUP_TOUR_PICKUP_LABELS, type GroupTourPageContent } from '@/lib/group-tours/cms-content'
import { cardPickupAreas, type CardPickupArea, type WithPickups } from '@/lib/group-tour-pickups/public'
import type { PickupKind } from '@/lib/group-tour-pickups/schema'
import { mainMealsOf } from '@/lib/group-tours/meals'

/**
 * Pure helpers shared by the listing, the detail page, the homepage
 * sections and their tests. Nothing here reads the database or the clock
 * on its own: callers pass `today` ("YYYY-MM-DD", Vietnam time) so a whole
 * page resolves against one instant and tests are deterministic.
 */

export const GROUP_TOUR_PATHS: Record<GroupTourMarket, string> = {
  INTERNATIONAL: '/tour-ghep-quoc-te',
  DOMESTIC: '/tour-ghep-trong-nuoc',
}

export const tourHref = (tour: Pick<GroupTour, 'market' | 'slug'>) => `${GROUP_TOUR_PATHS[tour.market]}/${tour.slug}`

/** Today's date in Vietnam as "YYYY-MM-DD". */
export function todayInVietnam(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}

/** Dates from today on, not cancelled, in date order. Past dates disappear on their own. */
export function upcomingDepartures(departures: GroupTourDeparture[], today: string): GroupTourDeparture[] {
  return departures
    .filter((d) => d.departureDate >= today && d.status !== 'CANCELLED')
    .sort((a, b) => a.departureDate.localeCompare(b.departureDate))
}

/** Lowest adult price among bookable upcoming dates (full dates only if nothing else is priced). */
export function priceFrom(upcoming: GroupTourDeparture[]): number | undefined {
  const priced = (list: GroupTourDeparture[]) => list.map((d) => d.priceAdult).filter((p): p is number => typeof p === 'number' && p > 0)
  const open = priced(upcoming.filter((d) => d.status !== 'FULL'))
  const all = open.length ? open : priced(upcoming)
  return all.length ? Math.min(...all) : undefined
}

// Repeating departures ------------------------------------------------------------

/** How far ahead a daily/weekly tour counts as "has dates" for month and season filters. */
export const RECURRENCE_HORIZON_DAYS = 180

const WEEKDAY_LONG = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7']

export const addDays = (isoDate: string, days: number) => {
  const date = new Date(`${isoDate}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

const weekdayOf = (isoDate: string) => new Date(`${isoDate}T00:00:00Z`).getUTCDay()

/** Does the pattern run on this date? WEEKLY without weekdays accepts any day (the day is agreed when booking). */
export function recurrenceRunsOn(rec: GroupTourRecurrence, isoDate: string): boolean {
  if (rec.startDate && isoDate < rec.startDate) return false
  if (rec.endDate && isoDate > rec.endDate) return false
  if (rec.pattern === 'WEEKLY' && rec.weekdays.length > 0) return rec.weekdays.includes(weekdayOf(isoDate))
  return true
}

/** Dates the pattern runs on from today, at most `limit` of them, within `horizonDays`. */
export function recurringDates(rec: GroupTourRecurrence, today: string, horizonDays = RECURRENCE_HORIZON_DAYS, limit = Infinity): string[] {
  const dates: string[] = []
  for (let i = 0; i <= horizonDays && dates.length < limit; i++) {
    const date = addDays(today, i)
    if (rec.endDate && date > rec.endDate) break
    if (recurrenceRunsOn(rec, date)) dates.push(date)
  }
  return dates
}

/** "Khởi hành hàng ngày", "Thứ 6 hàng tuần", "Thứ 6, Chủ nhật hàng tuần", "Khởi hành hàng tuần". */
export function recurrenceLabel(rec: GroupTourRecurrence): string {
  if (rec.pattern === 'DAILY') return 'Khởi hành hàng ngày'
  if (rec.weekdays.length === 0) return 'Khởi hành hàng tuần'
  const days = [...rec.weekdays].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => WEEKDAY_LONG[d])
  return `${days.join(', ')} hàng tuần`
}

/** Lowest adult price across dated departures, the repeating schedule and the hotel-class price list. */
export function tourPriceFrom(upcoming: GroupTourDeparture[], rec?: GroupTourRecurrence, options: GroupTourPriceOption[] = []): number | undefined {
  const prices = [priceFrom(upcoming), rec?.priceAdult, ...options.map((o) => o.priceAdult)].filter((p): p is number => typeof p === 'number' && p > 0)
  return prices.length ? Math.min(...prices) : undefined
}

/** Earliest bookable date: a dated departure or the next day the pattern runs. */
export function nextDepartureDate(upcoming: GroupTourDeparture[], rec: GroupTourRecurrence | undefined, today: string): string | undefined {
  const dated = upcoming.find((d) => d.status !== 'FULL')?.departureDate
  const repeating = rec ? recurringDates(rec, today, RECURRENCE_HORIZON_DAYS, 1)[0] : undefined
  return [dated, repeating].filter((d): d is string => Boolean(d)).sort()[0]
}

/**
 * Days between leaving and coming back. Usually days - 1, but overnight-bus
 * tours ("3N3Đ": the bus leaves the evening before day 1) come back `nights` days later.
 */
export const tripSpanDays = (durationDays: number, durationNights = 0) => Math.max(durationDays - 1, durationNights, 0)

export function returnDateOf(
  departure: Pick<GroupTourDeparture, 'departureDate' | 'returnDate'>,
  durationDays: number,
  durationNights = 0,
): string {
  if (departure.returnDate) return departure.returnDate
  return addDays(departure.departureDate, tripSpanDays(durationDays, durationNights))
}

export const monthKey = (isoDate: string) => isoDate.slice(0, 7)

export function monthLabel(key: string, withYear = true): string {
  const [year, month] = key.split('-')
  return withYear ? `Tháng ${Number(month)}/${year}` : `Tháng ${Number(month)}`
}

export const SEASONS = [
  { id: 'xuan', label: 'Mùa xuân', months: [2, 3, 4] },
  { id: 'he', label: 'Mùa hè', months: [5, 6, 7] },
  { id: 'thu', label: 'Mùa thu', months: [8, 9, 10] },
  { id: 'dong', label: 'Mùa đông', months: [11, 12, 1] },
] as const
export type SeasonId = (typeof SEASONS)[number]['id']

export function seasonOf(isoDate: string): SeasonId {
  const month = Number(isoDate.slice(5, 7))
  return SEASONS.find((s) => (s.months as readonly number[]).includes(month))!.id
}

const WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']

/** "2027-03-18" → { dm: "18/03", dmy: "18/03/2027", weekday: "T5" } */
export function formatDate(isoDate: string) {
  const [year, month, day] = isoDate.split('-')
  const weekday = WEEKDAYS[new Date(`${isoDate}T00:00:00Z`).getUTCDay()]
  return { dm: `${day}/${month}`, dmy: `${day}/${month}/${year}`, weekday }
}

export function formatVnd(amount: number): string {
  return `${amount.toLocaleString('vi-VN')}đ`
}

/** 14990000 → "14,99 triệu" for compact chips; under one million in full, 620000 → "620.000đ". */
export function formatMillions(amount: number): string {
  if (amount < 1_000_000) return formatVnd(amount)
  const millions = amount / 1_000_000
  return `${millions.toLocaleString('vi-VN', { maximumFractionDigits: 2 })} triệu`
}

export const durationLabel = (days: number, nights: number) => (nights === 0 ? `${days} ngày` : `${days}N${nights}Đ`)
export const durationLong = (days: number, nights: number) => `${days} ngày ${nights} đêm`

export function hotelLabel(min?: number, max?: number): string | undefined {
  if (!min && !max) return undefined
  if (min && max && max !== min) return `Khách sạn ${min}–${max}★`
  return `Khách sạn ${min ?? max}★`
}

export const TRANSPORT_LABELS: Record<TransportMode, string> = {
  FLIGHT: 'Máy bay',
  TRAIN: 'Tàu hỏa',
  HIGH_SPEED_TRAIN: 'Tàu hỏa cao tốc',
  BUS: 'Xe du lịch',
  SLEEPER_BUS: 'Xe giường nằm',
  CRUISE: 'Du thuyền',
  FAST_FERRY: 'Tàu thủy cao tốc',
  SPEEDBOAT: 'Cano cao tốc',
}

export const transportLabels = (modes: readonly TransportMode[]) => modes.map((m) => TRANSPORT_LABELS[m])

export const DEPARTURE_STATUS_LABELS: Record<DepartureStatus, string> = {
  OPEN: 'Nhận khách',
  LIMITED: 'Sắp đầy',
  FULL: 'Hết chỗ',
  CANCELLED: 'Đã hủy',
}

/** LIMITED when staff said so, or when few seats are left. */
export function effectiveStatus(departure: GroupTourDeparture, limitedThreshold = 5): DepartureStatus {
  if (departure.status !== 'OPEN') return departure.status
  if (departure.seatsAvailable === 0) return 'FULL'
  if (departure.seatsAvailable !== undefined && departure.seatsAvailable <= limitedThreshold) return 'LIMITED'
  return 'OPEN'
}

/** Some date still on sale has no known seats, so the visitor is invited to ask. */
export function asksForSeats(tour: Pick<GroupTour, 'departures' | 'recurrence'> & WithSeatAsks, today: string): boolean {
  return Boolean(tour.askSeats && (upcomingDepartures(tour.departures, today).some((d) => d.askSeats) || (tour.recurrence && recurringDates(tour.recurrence, today).length)))
}

// Listing view model -----------------------------------------------------------

export interface TourCardDeparture {
  date: string
  priceAdult?: number
  status: DepartureStatus
  note?: string
}

/** Everything a card and the filters need; plain JSON so it can cross to the client. */
export interface TourCardModel {
  id: string
  market: GroupTourMarket
  code?: string
  /** MV_THS_TQ_001, shown on the card. */
  tourCode?: string
  slug: string
  href: string
  name: string
  route?: string
  summary: string
  region: string
  countries: string[]
  destinations: string[]
  themes: string[]
  durationDays: number
  durationNights: number
  departureCities: string[]
  /** Khu vực đón khách theo thứ tự tuyến; `clear` = đã có chỗ hoặc giờ đón. */
  pickupAreas: CardPickupArea[]
  pickupKinds: PickupKind[]
  /** Chữ "Đón tại" và "liên hệ giờ đón" từ CMS mục pickup. */
  pickupText: { label: string; unclear: string }
  carrier?: string
  transportModes: TransportMode[]
  hotelStarsMin?: number
  hotelStarsMax?: number
  image?: { src: string; alt: string }
  images: { src: string; alt: string }[]
  priceFrom?: number
  departures: TourCardDeparture[]
  /** "Liên hệ để biết chỗ" (CMS mục quote): a date still on sale has no known seats. */
  askSeats?: string
  /** Set for daily/weekly tours: "Khởi hành hàng ngày", "Thứ 6 hàng tuần". */
  recurrence?: { label: string; next?: string; note?: string }
  months: string[]
  seasons: SeasonId[]
  isFeatured: boolean
  position: number
  /** "Quà tặng đặc biệt" và số bữa chính (owner 14/12/2026); chữ lấy từ CMS mục gifts. */
  perks?: { gift?: { badge: string; title: string; more: number }; meals?: string }
}

export function cardPerks(tour: GroupTour, labels: GroupTourPageContent['gifts'] = GROUP_TOUR_GIFT_LABELS): TourCardModel['perks'] {
  const gifts = tour.spec?.gifts ?? []
  const meals = mainMealsOf(tour)
  if (!gifts.length && meals === undefined) return undefined
  return {
    ...(gifts.length ? { gift: { badge: labels.badge, title: gifts[0].title, more: gifts.length - 1 } } : {}),
    ...(meals !== undefined ? { meals: `${meals} ${labels.mealsLabel}` } : {}),
  }
}

export function toCardModel(
  tour: GroupTour & WithPickups & WithSeatAsks,
  today: string,
  giftLabels?: GroupTourPageContent['gifts'],
  pickupText: GroupTourPageContent['pickup'] = GROUP_TOUR_PICKUP_LABELS,
  askLabel: string = GROUP_TOUR_ASK_LABELS.label,
): TourCardModel {
  const upcoming = upcomingDepartures(tour.departures, today)
  const rec = tour.recurrence
  const repeating = rec ? recurringDates(rec, today) : []
  const allDates = [...upcoming.map((d) => d.departureDate), ...repeating]
  return {
    id: tour.id,
    market: tour.market,
    code: tour.code,
    tourCode: mvTourCode(tour),
    slug: tour.slug,
    href: tourHref(tour),
    name: tour.name,
    route: tour.route,
    summary: tour.summary,
    region: tour.region,
    countries: tour.countries,
    destinations: tour.destinations,
    themes: tour.themes,
    durationDays: tour.durationDays,
    durationNights: tour.durationNights,
    departureCities: tour.departureCities,
    pickupAreas: cardPickupAreas(tour),
    pickupKinds: [...new Set((tour.pickups ?? []).map((p) => p.kind))],
    pickupText: { label: pickupText.cardLabel, unclear: pickupText.cardUnclear },
    carrier: tour.carrier,
    transportModes: tour.transportModes,
    hotelStarsMin: tour.hotelStarsMin,
    hotelStarsMax: tour.hotelStarsMax,
    image: tour.gallery[0] ? { src: tour.gallery[0].src, alt: tour.gallery[0].alt } : undefined,
    images: tour.gallery.slice(0, 4).map((g) => ({ src: g.src, alt: g.alt })),
    priceFrom: tourPriceFrom(upcoming, rec, tour.priceOptions),
    departures: upcoming.map((d) => ({
      date: d.departureDate,
      priceAdult: d.priceAdult,
      status: effectiveStatus(d),
      note: d.note,
    })),
    askSeats: asksForSeats(tour, today) ? askLabel : undefined,
    recurrence: rec && repeating.length > 0 ? { label: recurrenceLabel(rec), next: repeating[0], note: rec.note } : undefined,
    months: [...new Set(allDates.map(monthKey))].sort(),
    seasons: [...new Set(allDates.map(seasonOf))],
    isFeatured: tour.isFeatured,
    position: tour.position,
    perks: cardPerks(tour, giftLabels),
  }
}

// Filters ----------------------------------------------------------------------

export const PRICE_BUCKETS = [
  { id: 'duoi-10', label: 'Dưới 10 triệu', min: 0, max: 10_000_000 },
  { id: '10-20', label: '10 – 20 triệu', min: 10_000_000, max: 20_000_000 },
  { id: '20-40', label: '20 – 40 triệu', min: 20_000_000, max: 40_000_000 },
  { id: 'tren-40', label: 'Trên 40 triệu', min: 40_000_000, max: Infinity },
  { id: 'lien-he', label: 'Liên hệ báo giá', min: -1, max: -1 },
] as const

export const DURATION_BUCKETS = [
  { id: '2-4', label: '2 – 4 ngày', min: 2, max: 4 },
  { id: '5-6', label: '5 – 6 ngày', min: 5, max: 6 },
  { id: '7-10', label: '7 – 10 ngày', min: 7, max: 10 },
  { id: 'tren-10', label: 'Trên 10 ngày', min: 11, max: 99 },
] as const

export const SORTS = [
  { id: 'goi-y', label: 'Gợi ý' },
  { id: 'khoi-hanh', label: 'Khởi hành sớm nhất' },
  { id: 'gia-tang', label: 'Giá thấp đến cao' },
  { id: 'gia-giam', label: 'Giá cao đến thấp' },
  { id: 'ngan-ngay', label: 'Số ngày ít nhất' },
] as const
export type SortId = (typeof SORTS)[number]['id']

export interface TourFilters {
  q?: string
  region?: string
  country?: string
  price?: string
  duration?: string
  month?: string
  season?: string
  carrier?: string
  transport?: string
  stars?: string
  /** Old links "?from=Hà Nội": the listing turns them into `pickup` (pickupFromLegacy). */
  from?: string
  /** Khu vực đón khách: slug of the area. */
  pickup?: string
  /** Hình thức đón: PickupKind. */
  pickupKind?: string
  theme?: string
  sort?: SortId
}

export const FILTER_KEYS = ['q', 'region', 'country', 'price', 'duration', 'month', 'season', 'carrier', 'transport', 'stars', 'from', 'pickup', 'pickupKind', 'theme', 'sort'] as const

/** Lower-case, no Vietnamese diacritics, đ → d: "Đài Loan" → "dai loan". */
export function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
}

function matchesSearch(tour: TourCardModel, q: string): boolean {
  const haystack = fold(
    [tour.name, tour.route, tour.tourCode, tour.code, tour.carrier, tour.region, ...tour.countries, ...tour.destinations, ...tour.themes, ...tour.departureCities, 'đón tại', ...tour.pickupAreas.map((a) => a.name)]
      .filter(Boolean)
      .join(' '),
  )
  return fold(q)
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word))
}

export function matchesFilters(tour: TourCardModel, f: TourFilters): boolean {
  if (f.q && !matchesSearch(tour, f.q)) return false
  if (f.region && tour.region !== f.region) return false
  if (f.country && !tour.countries.includes(f.country)) return false
  if (f.carrier && tour.carrier !== f.carrier) return false
  if (f.transport && !tour.transportModes.includes(f.transport as TransportMode)) return false
  if (f.from && !tour.departureCities.includes(f.from)) return false
  if (f.pickup && !tour.pickupAreas.some((a) => a.slug === f.pickup)) return false
  if (f.pickupKind && !tour.pickupKinds.includes(f.pickupKind as PickupKind)) return false
  if (f.theme && !tour.themes.includes(f.theme)) return false
  if (f.month && !tour.months.includes(f.month)) return false
  if (f.season && !tour.seasons.includes(f.season as SeasonId)) return false
  if (f.stars) {
    const stars = Number(f.stars)
    const min = tour.hotelStarsMin ?? tour.hotelStarsMax
    const max = tour.hotelStarsMax ?? tour.hotelStarsMin
    if (!min || !max || stars < min || stars > max) return false
  }
  if (f.duration) {
    const bucket = DURATION_BUCKETS.find((b) => b.id === f.duration)
    if (bucket && (tour.durationDays < bucket.min || tour.durationDays > bucket.max)) return false
  }
  if (f.price) {
    const bucket = PRICE_BUCKETS.find((b) => b.id === f.price)
    if (bucket) {
      if (bucket.id === 'lien-he') {
        if (tour.priceFrom !== undefined) return false
      } else if (tour.priceFrom === undefined || tour.priceFrom < bucket.min || tour.priceFrom >= bucket.max) {
        return false
      }
    }
  }
  return true
}

/** "?from=Hà Nội" shared before pickup points existed → the same place in "Đón khách tại". */
export function pickupFromLegacy(filters: TourFilters, tours: TourCardModel[]): TourFilters {
  const { from, ...rest } = filters
  if (!from || rest.pickup) return rest
  const area = tours.flatMap((t) => t.pickupAreas).find((a) => fold(a.name) === fold(from))
  return area ? { ...rest, pickup: area.slug } : filters
}

/** True when the tour can be booked on some upcoming date (dated or repeating). */
export const hasDates = (tour: Pick<TourCardModel, 'departures' | 'recurrence'>) => tour.departures.length > 0 || Boolean(tour.recurrence)

const nextDate = (tour: TourCardModel) =>
  [tour.departures[0]?.date, tour.recurrence?.next].filter((d): d is string => Boolean(d)).sort()[0] ?? '9999-12-31'

export function sortTours(tours: TourCardModel[], sort: SortId = 'goi-y'): TourCardModel[] {
  const list = [...tours]
  const price = (t: TourCardModel, missing: number) => t.priceFrom ?? missing
  switch (sort) {
    case 'khoi-hanh':
      return list.sort((a, b) => nextDate(a).localeCompare(nextDate(b)) || a.position - b.position)
    case 'gia-tang':
      return list.sort((a, b) => price(a, Infinity) - price(b, Infinity) || nextDate(a).localeCompare(nextDate(b)))
    case 'gia-giam':
      return list.sort((a, b) => price(b, -1) - price(a, -1) || nextDate(a).localeCompare(nextDate(b)))
    case 'ngan-ngay':
      return list.sort((a, b) => a.durationDays - b.durationDays || nextDate(a).localeCompare(nextDate(b)))
    default:
      // Featured first, then tours that still have dates, then manual order.
      return list.sort(
        (a, b) =>
          Number(b.isFeatured) - Number(a.isFeatured) ||
          Number(hasDates(b)) - Number(hasDates(a)) ||
          a.position - b.position ||
          nextDate(a).localeCompare(nextDate(b)),
      )
  }
}

/** The tours a homepage section shows: bookable or featured, best suggestions first. */
export const homepageTourCards = (tours: GroupTour[], today: string, giftLabels?: GroupTourPageContent['gifts'], limit = 8, pickupText?: GroupTourPageContent['pickup'], askLabel?: string): TourCardModel[] =>
  sortTours(tours.map((t) => toCardModel(t, today, giftLabels, pickupText, askLabel)).filter((t) => hasDates(t) || t.isFeatured)).slice(0, limit)

export function applyFilters(tours: TourCardModel[], filters: TourFilters): TourCardModel[] {
  return sortTours(
    tours.filter((t) => matchesFilters(t, filters)),
    filters.sort,
  )
}

export interface FilterOption {
  value: string
  label: string
  count: number
}

const countBy = (tours: TourCardModel[], pick: (t: TourCardModel) => string[]) => {
  const counts = new Map<string, number>()
  for (const tour of tours) for (const value of new Set(pick(tour))) counts.set(value, (counts.get(value) ?? 0) + 1)
  return counts
}

/** Options that actually exist in the data, with how many tours each has. */
export function buildFilterOptions(tours: TourCardModel[], pickupText: GroupTourPageContent['pickup'] = GROUP_TOUR_PICKUP_LABELS) {
  const toOptions = (counts: Map<string, number>, label: (v: string) => string = (v) => v, order?: (a: string, b: string) => number) =>
    [...counts.entries()]
      .sort(([a], [b]) => (order ? order(a, b) : a.localeCompare(b, 'vi')))
      .map(([value, count]) => ({ value, label: label(value), count }))

  const stars = new Map<string, number>()
  for (const tour of tours) {
    const min = tour.hotelStarsMin ?? tour.hotelStarsMax
    const max = tour.hotelStarsMax ?? tour.hotelStarsMin
    if (!min || !max) continue
    for (let s = min; s <= max; s++) stars.set(String(s), (stars.get(String(s)) ?? 0) + 1)
  }

  const areas = new Map(tours.flatMap((t) => t.pickupAreas).map((a) => [a.slug, a]))
  const kindOrder = Object.keys(pickupText.kindFilters)

  return {
    pickups: toOptions(
      countBy(tours, (t) => t.pickupAreas.map((a) => a.slug)),
      (v) => areas.get(v)?.name ?? v,
      (a, b) => (areas.get(a)?.position ?? 0) - (areas.get(b)?.position ?? 0) || a.localeCompare(b),
    ),
    pickupKinds: toOptions(
      countBy(tours, (t) => t.pickupKinds),
      (v) => pickupText.kindFilters[v as PickupKind] ?? v,
      (a, b) => kindOrder.indexOf(a) - kindOrder.indexOf(b),
    ),
    regions: toOptions(countBy(tours, (t) => [t.region])),
    countries: toOptions(countBy(tours, (t) => t.countries)),
    carriers: toOptions(countBy(tours, (t) => (t.carrier ? [t.carrier] : []))),
    transports: toOptions(countBy(tours, (t) => t.transportModes), (v) => TRANSPORT_LABELS[v as TransportMode] ?? v),
    themes: toOptions(countBy(tours, (t) => t.themes)),
    months: toOptions(countBy(tours, (t) => t.months), (v) => monthLabel(v)),
    seasons: SEASONS.map((s) => ({ value: s.id as string, label: s.label, count: tours.filter((t) => t.seasons.includes(s.id)).length })).filter(
      (o) => o.count > 0,
    ),
    stars: toOptions(stars, (v) => `${v} sao`, (a, b) => Number(a) - Number(b)),
    prices: PRICE_BUCKETS.map((b) => ({
      value: b.id as string,
      label: b.label,
      count: tours.filter((t) => matchesFilters(t, { price: b.id })).length,
    })).filter((o) => o.count > 0),
    durations: DURATION_BUCKETS.map((b) => ({
      value: b.id as string,
      label: b.label,
      count: tours.filter((t) => matchesFilters(t, { duration: b.id })).length,
    })).filter((o) => o.count > 0),
  }
}
export type GroupTourFilterOptions = ReturnType<typeof buildFilterOptions>

/** Departure dates grouped by month for the detail-page calendar. */
export function groupByMonth<T extends { departureDate: string }>(departures: T[]): { month: string; items: T[] }[] {
  const groups = new Map<string, T[]>()
  for (const d of departures) {
    const key = monthKey(d.departureDate)
    groups.set(key, [...(groups.get(key) ?? []), d])
  }
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([month, items]) => ({ month, items }))
}
