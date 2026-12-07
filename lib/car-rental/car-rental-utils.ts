import type { CarMode, CarRentalContent } from '@/lib/car-rental/car-rental-content'

type Route = CarRentalContent['routeBoard']['routes'][number]

/** 450000 → "450.000đ". */
export function formatVnd(value: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(value)}đ`
}

/** "450.000 – 500.000đ", "300.000đ", or null when there is no price. */
export function priceRange(min?: number, max?: number): string | null {
  if (min === undefined && max === undefined) return null
  const lo = min ?? max!
  const hi = max ?? min!
  if (lo === hi) return formatVnd(lo)
  const fmt = new Intl.NumberFormat('vi-VN')
  return `${fmt.format(Math.min(lo, hi))} – ${formatVnd(Math.max(lo, hi))}`
}

/** The price a route card shows, or null for "Liên hệ báo giá". */
export function routePrice(route: Route): { main: string; twoSeats: string | null } | null {
  if (!route.priceConfirmed) return null
  const main = priceRange(route.priceMin, route.priceMax)
  if (!main) return null
  return { main, twoSeats: route.mode === 'ghep' ? priceRange(route.twoSeatMin, route.twoSeatMax) : null }
}

/** "Hải Phòng" → "hai phong": compare places without accents or case. */
export function normalizePlace(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function placeMatches(query: string, place: string): boolean {
  const q = normalizePlace(query)
  if (!q) return true
  const p = normalizePlace(place)
  return p.includes(q) || q.includes(p)
}

/**
 * Does a route serve this trip? Empty fields match anything; a route that
 * runs both ways also matches the trip reversed. With only one place typed,
 * either end may match.
 */
export function routeMatches(route: Route, from: string, to: string): boolean {
  const f = from.trim()
  const t = to.trim()
  if (!f && !t) return true
  if (f && !t) return placeMatches(f, route.from) || (route.bothWays && placeMatches(f, route.to))
  if (!f && t) return placeMatches(t, route.to) || (route.bothWays && placeMatches(t, route.from))
  const forward = placeMatches(f, route.from) && placeMatches(t, route.to)
  const back = route.bothWays && placeMatches(f, route.to) && placeMatches(t, route.from)
  return forward || back
}

/** The route in the direction the visitor typed (a ⇄ route searched as B → A gives B → A). */
export function orientRoute(route: Route, from: string, to: string): { from: string; to: string } {
  const reversed =
    route.bothWays &&
    ((from.trim() !== '' && placeMatches(from, route.to) && !placeMatches(from, route.from)) ||
      (from.trim() === '' && to.trim() !== '' && placeMatches(to, route.from) && !placeMatches(to, route.to)))
  return reversed ? { from: route.to, to: route.from } : { from: route.from, to: route.to }
}

/** Every place named on a visible route, in first-seen order (for filters and suggestions). */
export function routePlaces(routes: Route[]): string[] {
  const seen = new Map<string, string>()
  for (const r of routes) {
    if (!r.show) continue
    for (const p of [r.from, r.to]) {
      const key = normalizePlace(p)
      if (!seen.has(key)) seen.set(key, p)
    }
  }
  return [...seen.values()]
}

/**
 * Stops of the hero route line, in geographic order (west → east along the
 * Hà Nội – Quảng Ninh corridor). Only places that appear in the CMS route list
 * are drawn, and the CMS spelling is kept as the label.
 */
const HERO_CORRIDOR = ['Hà Nội', 'Hải Phòng', 'Hạ Long', 'Cẩm Phả', 'Vân Đồn', 'Móng Cái']

export function heroRouteStops(places: string[], max = 4): string[] {
  const byKey = new Map(places.map((p) => [normalizePlace(p), p]))
  const ordered = HERO_CORRIDOR.map((p) => byKey.get(normalizePlace(p))).filter((p): p is string => Boolean(p))
  return ordered.length >= 2 ? ordered.slice(0, max) : places.slice(0, max)
}

export const MODE_FALLBACK_LABEL: Record<CarMode, string> = {
  ghep: 'Xe ghép',
  bao: 'Bao xe',
  'san-bay': 'Đưa đón sân bay',
  'tu-lai': 'Thuê xe tự lái',
}

export type TripDetails = {
  mode: CarMode
  from: string
  to: string
  date: string
  time: string
  passengers: string
  luggage: string
  vehicle: string
  days: string
  /** The route or offer the visitor picked on the page, e.g. "Bao xe Hà Nội ⇄ Hải Phòng (950.000 – 1.050.000đ)". */
  picked: string
}

/** "2026-12-24" → "24/12/2026"; anything else as typed. */
function viDate(value: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : value
}

/** The trip as one plain Vietnamese line (Telegram folds line breaks), for the sales email and Telegram. */
export function tripSummary(trip: TripDetails, modeLabel: string): string {
  const selfDrive = trip.mode === 'tu-lai'
  const lines = [
    `Hình thức: ${modeLabel}`,
    trip.picked && `Đã chọn trên trang: ${trip.picked}`,
    selfDrive ? trip.from && `Nơi nhận xe: ${trip.from}` : trip.from && `Điểm đón: ${trip.from}`,
    !selfDrive && trip.to && `Điểm đến: ${trip.to}`,
    (trip.date || trip.time) && `${selfDrive ? 'Ngày nhận xe' : 'Ngày giờ đi'}: ${[viDate(trip.date), trip.time].filter(Boolean).join(' lúc ')}`,
    selfDrive && trip.days && `Số ngày thuê: ${trip.days}`,
    !selfDrive && trip.passengers && `Số khách: ${trip.passengers}`,
    !selfDrive && trip.luggage && `Hành lý: ${trip.luggage}`,
    trip.vehicle && `Loại xe mong muốn: ${trip.vehicle}`,
  ]
  return lines.filter(Boolean).join(' | ')
}
