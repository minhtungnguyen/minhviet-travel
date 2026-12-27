import { anyTourCode, mvTourCode } from '@/lib/group-tours/tour-code'
import type { GroupTour, TipCurrency } from '@/modules/group-tours/schemas/group-tour.schema'
import { mainMealsOf } from '@/lib/group-tours/meals'
import { durationLabel, fold, formatVnd, hotelLabel, tourHref, tourPriceFrom, transportLabels, upcomingDepartures } from '@/lib/group-tours/derive'
import { slugify } from '@/lib/group-tours/slugify'

/**
 * So sánh tour cùng hành trình (bước D1, owner 14/12/2026).
 *
 * Like a shelf in an electronics shop: fridges of one line (same model,
 * different size) stand on one shelf, each with a spec card in the same
 * layout. `compareGroup` is the shelf; the system only SUGGESTS which tours
 * belong on it and a staff member confirms (phương án B). The table is
 * built from the spec card, never guessed: an empty field says "Chưa có
 * thông tin".
 */

/** Share of destinations two tours must have in common before the system suggests grouping them. */
export const SUGGEST_MIN_OVERLAP = 0.6
import { COMPARE_MAX } from '@/lib/group-tours/compare-links'
export { COMPARE_MAX, COMPARE_MIN } from '@/lib/group-tours/compare-links'

type Tour = GroupTour

const norm = (text: string) => fold(text).replace(/\s+/g, ' ').trim()

/** Places of a tour: its destinations, or the sights of its days when no destination is listed. */
export function placesOf(tour: Pick<Tour, 'destinations' | 'itinerary'>): string[] {
  if (tour.destinations.length) return tour.destinations
  return tour.itinerary.flatMap((d) => (d.sights ?? []).map((s) => s.name))
}

/** Shared places / places of the bigger tour: 4 of 5 in common = 0.8. 0 when either lists none. */
export function routeOverlap(a: Pick<Tour, 'destinations' | 'itinerary'>, b: Pick<Tour, 'destinations' | 'itinerary'>): number {
  const A = new Set(placesOf(a).map(norm))
  const B = new Set(placesOf(b).map(norm))
  if (A.size === 0 || B.size === 0) return 0
  let shared = 0
  for (const p of A) if (B.has(p)) shared += 1
  return shared / Math.max(A.size, B.size)
}

function sameStart(a: Tour, b: Tour): boolean {
  if (!a.departureCities.length || !b.departureCities.length) return true
  const A = new Set(a.departureCities.map(norm))
  return b.departureCities.some((c) => A.has(norm(c)))
}

/** Staff pressed "Bỏ qua" for this pair (on either tour). */
export function wasSkipped(a: Pick<Tour, 'id' | 'spec'>, b: Pick<Tour, 'id' | 'spec'>): boolean {
  return Boolean(a.spec?.compareSkip?.includes(b.id) || b.spec?.compareSkip?.includes(a.id))
}

/** Same market, same number of days, same starting city, ≥ 60 % places in common, not skipped. */
export function isGroupCandidate(a: Tour, b: Tour): boolean {
  if (a.id === b.id || a.market !== b.market || a.durationDays !== b.durationDays) return false
  if (a.status === 'ARCHIVED' || b.status === 'ARCHIVED') return false
  if (wasSkipped(a, b) || !sameStart(a, b)) return false
  return routeOverlap(a, b) >= SUGGEST_MIN_OVERLAP
}

const inSameGroup = (a: Tour, b: Tour) => Boolean(a.compareGroup && a.compareGroup === b.compareGroup)

/** Tours the system suggests putting in the same group as `tour`, best match first. */
export function suggestionsFor(tour: Tour, all: Tour[]): Tour[] {
  return all
    .filter((b) => isGroupCandidate(tour, b) && !inSameGroup(tour, b))
    .sort((x, y) => routeOverlap(tour, y) - routeOverlap(tour, x) || x.name.localeCompare(y.name, 'vi'))
}

export type PendingSuggestion = { a: Tour; b: Tour; overlap: number }

/** Every pair still waiting for a staff decision, for the "Gợi ý gom nhóm" page. */
export function pendingSuggestions(all: Tour[]): PendingSuggestion[] {
  const out: PendingSuggestion[] = []
  for (let i = 0; i < all.length; i += 1) {
    for (let j = i + 1; j < all.length; j += 1) {
      const [a, b] = [all[i], all[j]]
      if (isGroupCandidate(a, b) && !inSameGroup(a, b)) out.push({ a, b, overlap: routeOverlap(a, b) })
    }
  }
  return out.sort((x, y) => y.overlap - x.overlap || x.a.name.localeCompare(y.a.name, 'vi'))
}

/** What a light list row must carry to be counted by countPendingSuggestions. */
export type SuggestionRow = Pick<Tour, 'id' | 'market' | 'status' | 'durationDays' | 'departureCities' | 'destinations' | 'compareGroup'> & { compareSkip: string[] }

/**
 * pendingSuggestions(...).length from light rows. Each tour is normalised once
 * and only compared inside its own market and number of days, so 1.000 tours
 * do not slow the list down. Tours without destinations are not counted (the
 * suggestion page reads the sights of their days instead).
 */
export function countPendingSuggestions(rows: SuggestionRow[]): number {
  const shelves = new Map<string, { row: SuggestionRow; cities: string[]; places: Set<string> }[]>()
  for (const row of rows) {
    if (row.status === 'ARCHIVED' || row.destinations.length === 0) continue
    const key = `${row.market}|${row.durationDays}`
    shelves.set(key, [...(shelves.get(key) ?? []), { row, cities: row.departureCities.map(norm), places: new Set(row.destinations.map(norm)) }])
  }
  let count = 0
  for (const shelf of shelves.values()) {
    shelf.forEach((a, i) => {
      for (const b of shelf.slice(i + 1)) {
        if (a.row.compareGroup && a.row.compareGroup === b.row.compareGroup) continue
        if (a.row.compareSkip.includes(b.row.id) || b.row.compareSkip.includes(a.row.id)) continue
        if (a.cities.length && b.cities.length && !b.cities.some((c) => a.cities.includes(c))) continue
        let shared = 0
        for (const place of a.places) if (b.places.has(place)) shared += 1
        if (shared / Math.max(a.places.size, b.places.size) >= SUGGEST_MIN_OVERLAP) count += 1
      }
    })
  }
  return count
}

/** Tours sharing `tour`'s group (itself included), archived ones left out. */
export function groupMembers(tour: Pick<Tour, 'id' | 'compareGroup'>, all: Tour[]): Tour[] {
  if (!tour.compareGroup) return []
  return all.filter((t) => t.compareGroup === tour.compareGroup && t.status !== 'ARCHIVED')
}

/**
 * Group key for a new pair: an existing group of either tour wins; otherwise
 * "<first shared place>-<days>n<nights>d", made unique against keys in use.
 */
export function proposeGroupKey(a: Tour, b: Tour, keysInUse: Iterable<string>): string {
  if (a.compareGroup) return a.compareGroup
  if (b.compareGroup) return b.compareGroup
  const B = new Set(placesOf(b).map(norm))
  const shared = placesOf(a).find((p) => B.has(norm(p))) ?? a.countries[0] ?? a.region
  const base = slugify(`${shared} ${durationLabel(a.durationDays, a.durationNights)}`, 60) || 'nhom-tour'
  const used = new Set(keysInUse)
  if (!used.has(base)) return base
  for (let n = 2; ; n += 1) if (!used.has(`${base}-${n}`)) return `${base}-${n}`
}

// Public table -------------------------------------------------------------------

export type BadgeKind = 'recommended' | 'cheapest' | 'most_sights' | 'best_hotel' | 'no_shop'
export type CompareBadge = { kind: BadgeKind; label: string; reason: string }

export type CompareColumn = {
  id: string
  name: string
  href: string
  code?: string
  priceFrom?: number
  image?: { src: string; alt: string }
  badges: CompareBadge[]
}

export type CompareCell = { lines: string[]; empty: boolean; note?: string }
export type CompareRow = { key: string; label: string; same: boolean; cells: CompareCell[] }
export type Comparison = { columns: CompareColumn[]; rows: CompareRow[]; same: CompareRow[] }

export const NO_INFO = 'Chưa có thông tin'

const EXTRA_COST = /phòng đơn|visa|bảo hiểm|phụ thu|thị thực/i

const sightsOf = (t: Tour) => {
  const fromDays = t.itinerary.flatMap((d) => d.sights ?? [])
  return fromDays.length ? fromDays : t.destinations.map((name) => ({ name, entry: undefined }))
}

const bestStars = (t: Tour) => Math.max(0, ...(t.spec?.hotels ?? []).map((h) => h.stars ?? 0), t.hotelStarsMax ?? 0, t.hotelStarsMin ?? 0)

function cell(lines: (string | undefined | false)[], note?: string): CompareCell {
  const clean = lines.filter((l): l is string => Boolean(l && l.trim()))
  return clean.length ? { lines: clean, empty: false, note } : { lines: [NO_INFO], empty: true, note }
}

function priceCell(t: Tour, today: string): CompareCell {
  const from = tourPriceFrom(upcomingDepartures(t.departures, today), t.recurrence, t.priceOptions)
  const options = t.priceOptions.filter((o) => o.priceAdult).map((o) => `${o.label}: ${formatVnd(o.priceAdult as number)}`)
  return cell([from ? `Từ ${formatVnd(from)}` : 'Liên hệ báo giá', ...options])
}

function hotelCell(t: Tour): CompareCell {
  const named = (t.spec?.hotels ?? []).map((h) => [h.name, h.stars ? `${h.stars}★` : '', h.area === 'CENTER' ? 'trung tâm' : h.area === 'SUBURB' ? 'ngoại ô' : ''].filter(Boolean).join(', '))
  if (named.length) return cell(named)
  return cell([hotelLabel(t.hotelStarsMin, t.hotelStarsMax), t.priceOptions.length > 1 ? `${t.priceOptions.length} lựa chọn hạng khách sạn` : undefined])
}

function mealsCell(t: Tour): CompareCell {
  const s = t.spec
  const main = mainMealsOf(t)
  return cell([
    main !== undefined ? `${main} bữa chính` : undefined,
    s?.specialtyMeals?.length ? `Đặc sản: ${s.specialtyMeals.join(', ')}` : undefined,
    ...(s?.gifts ?? []).map((g) => `Tặng: ${g.title}`),
  ])
}

function shoppingLines(t: Tour): string[] {
  const s = t.spec
  const places = (s?.shoppingPlaces ?? []).map((p) => (p.day ? `Ngày ${p.day}: ${p.name}` : p.name))
  if (s?.shoppingStops === 0) return ['No Shop, không ghé điểm mua sắm']
  const count = s?.shoppingStops ?? (places.length || undefined)
  if (count === undefined) return []
  return [`${count} điểm mua sắm bắt buộc`, ...places, s?.shoppingNote].filter((l): l is string => Boolean(l))
}

/** "No Shop" / list of mandatory stops, also shown on every tour page. Empty = nothing known. */
export function shoppingSummary(t: Tour): { noShop: boolean; lines: string[] } {
  return { noShop: t.spec?.shoppingStops === 0, lines: shoppingLines(t) }
}

const formatTip = (amount: number, currency?: TipCurrency) =>
  !currency || currency === 'VND' ? formatVnd(amount) : `${amount.toLocaleString('vi-VN')} ${currency}`

/**
 * Tiền tip (owner 14/12/2026): tour quốc tế thường ghi mức tip mỗi ngày cho
 * HDV và lái xe; tour trong nước giá không gồm tip và tip là tự nguyện, nên
 * tour trong nước chưa khai gì vẫn hiện "Tip tự nguyện, không bắt buộc".
 */
export function tipLines(t: Pick<Tour, 'spec' | 'market' | 'durationDays'>): string[] {
  const s = t.spec ?? {}
  const mode = s.tipMode ?? (s.tipIncluded === true ? 'INCLUDED' : s.tipIncluded === false ? 'REQUIRED' : t.market === 'DOMESTIC' ? 'VOLUNTARY' : undefined)
  const cur = s.tipCurrency
  const parts = [
    s.tipGuidePerDay ? `HDV ${formatTip(s.tipGuidePerDay, cur)}` : undefined,
    s.tipDriverPerDay ? `lái xe ${formatTip(s.tipDriverPerDay, cur)}` : undefined,
    s.tipTotalPerDay ? `HDV và lái xe ${formatTip(s.tipTotalPerDay, cur)}` : undefined,
  ].filter(Boolean)
  const perDay = (s.tipTotalPerDay ?? 0) + (s.tipGuidePerDay ?? 0) + (s.tipDriverPerDay ?? 0)
  const head =
    mode === 'INCLUDED'
      ? 'Đã gồm tip HDV và lái xe trong giá tour'
      : mode === 'REQUIRED'
        ? 'Tip theo chương trình, chưa gồm trong giá'
        : mode === 'SUGGESTED'
          ? 'Mức tip gợi ý, chưa gồm trong giá, khách tùy ý'
          : mode === 'VOLUNTARY'
            ? 'Tip tự nguyện, không bắt buộc, chưa gồm trong giá'
            : undefined
  const lines = [
    head,
    mode !== 'INCLUDED' && parts.length ? `Mỗi khách mỗi ngày: ${parts.join(', ')}` : undefined,
    mode !== 'INCLUDED' && perDay > 0 && t.durationDays > 1 ? `Cả chuyến ${t.durationDays} ngày khoảng ${formatTip(perDay * t.durationDays, cur)}/khách` : undefined,
    s.tipNote,
  ]
  return lines.filter((l): l is string => Boolean(l))
}

function flightCell(t: Tour): CompareCell {
  if (!t.transportModes.includes('FLIGHT')) return { lines: ['Không đi máy bay'], empty: false }
  const first = t.transportLegs[0]
  const last = t.transportLegs[t.transportLegs.length - 1]
  return cell([
    t.carrier,
    t.spec?.directFlight === true ? 'Bay thẳng' : t.spec?.directFlight === false ? 'Có nối chuyến' : undefined,
    first?.departTime ? `Chiều đi ${first.departTime}` : undefined,
    last && last !== first && last.departTime ? `Chiều về ${last.departTime}` : undefined,
  ])
}

function roadCell(t: Tour): CompareCell {
  const road = [t.transportModes.includes('BUS') ? 'Ô tô' : undefined, t.transportModes.includes('SLEEPER_BUS') ? 'Xe giường nằm' : undefined].filter(Boolean)
  if (!road.length) return t.transportModes.includes('FLIGHT') ? { lines: ['Không'], empty: false } : cell([])
  return cell([road.join(', '), !t.transportModes.includes('FLIGHT') ? t.transportNote : undefined])
}

function sightNotes(tours: Tour[]): (string | undefined)[] {
  const sets = tours.map((t) => new Set(sightsOf(t).map((s) => norm(s.name))))
  return tours.map((t, i) => {
    const extra = sightsOf(t)
      .map((s) => s.name)
      .filter((name) => sets.some((other, j) => j !== i && !other.has(norm(name))))
    return extra.length ? `Có thêm ${[...new Set(extra)].join(', ')}` : undefined
  })
}

function uniqueBest(values: (number | undefined)[], pick: 'min' | 'max'): number {
  const known = values.map((v, i) => ({ v, i })).filter((x): x is { v: number; i: number } => typeof x.v === 'number' && x.v > 0)
  if (known.length < 2) return -1
  const best = pick === 'min' ? Math.min(...known.map((x) => x.v)) : Math.max(...known.map((x) => x.v))
  const winners = known.filter((x) => x.v === best)
  return winners.length === 1 ? winners[0].i : -1
}

const sameCells = (cells: CompareCell[]) => cells.every((c) => c.lines.join('|') === cells[0].lines.join('|') && !c.note)

/**
 * Side-by-side table of 2–4 tours: 10 criteria (owner 14/12/2026) plus the vehicles used (27/12/2026). Rows where
 * every tour says the same go to `same` ("Giống nhau"); rows no tour knows
 * anything about are dropped. Badges are rules, never AI: each says why.
 */
export function buildComparison(tours: Tour[], today: string): Comparison {
  const list = tours.slice(0, COMPARE_MAX)
  const notes = sightNotes(list)
  const prices = list.map((t) => tourPriceFrom(upcomingDepartures(t.departures, today), t.recurrence, t.priceOptions))
  const sightCounts = list.map((t) => sightsOf(t).length)

  const all: CompareRow[] = [
    { key: 'price', label: 'Giá', cells: list.map((t) => priceCell(t, today)) },
    { key: 'hotel', label: 'Khách sạn', cells: list.map(hotelCell) },
    { key: 'meals', label: 'Bữa ăn', cells: list.map(mealsCell) },
    {
      key: 'sights',
      label: 'Điểm tham quan',
      cells: list.map((t, i) => {
        const sights = sightsOf(t)
        const tickets = sights.filter((s) => s.entry === 'TICKET').length
        return cell([sights.length ? `${sights.length} điểm${tickets ? `, ${tickets} điểm có vé vào cửa` : ''}` : undefined, ...sights.map((s) => s.name)], notes[i])
      }),
    },
    { key: 'shopping', label: 'Mua sắm', cells: list.map((t) => cell(shoppingLines(t))) },
    { key: 'tip', label: 'Tiền tip', cells: list.map((t) => cell(tipLines(t))) },
    { key: 'transport', label: 'Phương tiện', cells: list.map((t) => cell(transportLabels(t.transportModes))) },
    { key: 'flight', label: 'Bay', cells: list.map(flightCell) },
    { key: 'road', label: 'Đường bộ', cells: list.map(roadCell) },
    {
      key: 'extra',
      label: 'Chi phí ngoài giá',
      cells: list.map((t) => cell([t.singleSupplementNote, ...t.excludes.filter((e) => EXTRA_COST.test(e))].slice(0, 4))),
    },
    { key: 'free', label: 'Thời gian tự do', cells: list.map((t) => cell([t.spec?.freeSessions !== undefined ? `${t.spec.freeSessions} buổi tự do` : undefined])) },
  ].map((r) => ({ ...r, same: sameCells(r.cells) }))

  const known = all.filter((r) => r.cells.some((c) => !c.empty))
  const flightRelevant = list.some((t) => t.transportModes.includes('FLIGHT'))
  const rows = known.filter((r) => !(r.key === 'flight' && !flightRelevant))

  const cheapest = uniqueBest(prices, 'min')
  const mostSights = uniqueBest(sightCounts, 'max')
  const bestHotel = uniqueBest(list.map(bestStars), 'max')

  const columns: CompareColumn[] = list.map((t, i) => {
    const badges: CompareBadge[] = []
    if (t.spec?.recommendedReason) badges.push({ kind: 'recommended', label: 'Minh Việt khuyên chọn', reason: t.spec.recommendedReason })
    if (i === cheapest) badges.push({ kind: 'cheapest', label: 'Giá tốt nhất', reason: 'Giá từ thấp nhất trong các tour đang so' })
    if (i === mostSights) badges.push({ kind: 'most_sights', label: 'Nhiều điểm tham quan nhất', reason: `${sightCounts[i]} điểm tham quan` })
    if (i === bestHotel) badges.push({ kind: 'best_hotel', label: 'Khách sạn tốt nhất', reason: `Khách sạn ${bestStars(t)}★` })
    if (t.spec?.shoppingStops === 0) badges.push({ kind: 'no_shop', label: 'No Shop', reason: 'Không ghé điểm mua sắm' })
    return {
      id: t.id,
      name: t.name,
      href: tourHref(t),
      code: mvTourCode(t),
      priceFrom: prices[i],
      image: t.gallery[0] ? { src: t.gallery[0].src, alt: t.gallery[0].alt } : undefined,
      badges,
    }
  })

  return { columns, rows: rows.filter((r) => !r.same), same: rows.filter((r) => r.same) }
}

/** Tours of `tour`'s confirmed group shown on its public page: itself first, then by price, at most 4. */
export function sameRouteChoices(tour: Tour, all: Tour[], today: string): Tour[] {
  if (!tour.compareGroup) return []
  const others = all
    .filter((t) => t.id !== tour.id && t.compareGroup === tour.compareGroup && t.status === 'PUBLISHED')
    .map((t) => ({ t, p: tourPriceFrom(upcomingDepartures(t.departures, today), t.recurrence, t.priceOptions) ?? Number.MAX_SAFE_INTEGER }))
    .sort((x, y) => x.p - y.p)
    .map((x) => x.t)
  return others.length ? [tour, ...others].slice(0, COMPARE_MAX) : []
}

/** The spec card without staff-only keys, for public pages. */
export function publicSpec<T extends { spec?: Tour['spec'] }>(tour: T): T {
  if (!tour.spec?.compareSkip) return tour
  const { compareSkip: _skip, ...rest } = tour.spec
  void _skip
  return { ...tour, spec: rest }
}

// Admin panel ---------------------------------------------------------------------

export type GroupPanelTour = { id: string; name: string; code?: string; status: Tour['status']; priceFrom?: number; recommendedReason?: string }
export type GroupPanelSuggestion = GroupPanelTour & { overlapPercent: number; shared: string[]; onlyHere: string[]; onlyThere: string[] }
export type GroupPanelModel = {
  compareGroup?: string
  recommendedReason?: string
  members: GroupPanelTour[]
  suggestions: GroupPanelSuggestion[]
  /** Same market, not in the group yet: for "Thêm tour vào nhóm" by hand. */
  candidates: GroupPanelTour[]
}

function panelTour(t: Tour, today: string): GroupPanelTour {
  return {
    id: t.id,
    name: t.name,
    code: anyTourCode(t),
    status: t.status,
    priceFrom: tourPriceFrom(upcomingDepartures(t.departures, today), t.recurrence, t.priceOptions),
    recommendedReason: t.spec?.recommendedReason,
  }
}

/** Which places two tours share and where they differ, for the suggestion card. */
export function placeDiff(a: Pick<Tour, 'destinations' | 'itinerary'>, b: Pick<Tour, 'destinations' | 'itinerary'>) {
  const A = placesOf(a)
  const B = placesOf(b)
  const setA = new Set(A.map(norm))
  const setB = new Set(B.map(norm))
  return { shared: A.filter((p) => setB.has(norm(p))), onlyHere: A.filter((p) => !setB.has(norm(p))), onlyThere: B.filter((p) => !setA.has(norm(p))) }
}

export function toGroupPanelModel(tour: Tour, all: Tour[], today: string): GroupPanelModel {
  const members = groupMembers(tour, all).filter((t) => t.id !== tour.id)
  const memberIds = new Set(members.map((m) => m.id))
  return {
    compareGroup: tour.compareGroup,
    recommendedReason: tour.spec?.recommendedReason,
    members: members.map((t) => panelTour(t, today)),
    suggestions: suggestionsFor(tour, all).map((t) => ({ ...panelTour(t, today), overlapPercent: Math.round(routeOverlap(tour, t) * 100), ...placeDiff(tour, t) })),
    candidates: all
      .filter((t) => t.id !== tour.id && t.market === tour.market && t.status !== 'ARCHIVED' && !memberIds.has(t.id))
      .sort((x, y) => Number(y.durationDays === tour.durationDays) - Number(x.durationDays === tour.durationDays) || x.name.localeCompare(y.name, 'vi'))
      .map((t) => panelTour(t, today)),
  }
}
