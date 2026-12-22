import type { AgeBand, Availability, Combo, ComboDeparture, Prices } from '@/lib/scheduled-combos/schema'
import { addDays } from '@/lib/group-tours/derive'

/** Pure rules for the public pages. Dates are ISO strings, "today" is Vietnam's. */

export const COMBO_BASE_PATH = '/combo/co-lich'
export const comboHref = (slug: string) => `${COMBO_BASE_PATH}/${slug}`

/** Oldest band = the "người lớn" price every "giá từ" uses. */
export const adultBand = (bands: AgeBand[]) => [...bands].sort((a, b) => b.minAge - a.minAge)[0]

export const nightsOf = (d: Pick<ComboDeparture, 'departureDate' | 'returnDate'>) =>
  Math.round((Date.parse(`${d.returnDate}T00:00:00Z`) - Date.parse(`${d.departureDate}T00:00:00Z`)) / 86_400_000)

/**
 * Seat status a visitor may rely on. When the seats were last checked longer
 * ago than the combo allows, "còn chỗ" is no longer a fact: say "liên hệ".
 * "Hết chỗ" stays.
 */
export function shownAvailability(d: Pick<ComboDeparture, 'availability'>, combo: Pick<Combo, 'seatsCheckedAt' | 'seatsFreshHours'>, now: Date): Availability {
  if (d.availability === 'FULL') return 'FULL'
  const checked = combo.seatsCheckedAt ? Date.parse(combo.seatsCheckedAt) : NaN
  if (!Number.isFinite(checked) || now.getTime() - checked > combo.seatsFreshHours * 3_600_000) return 'ASK'
  return d.availability
}

/** "22:30, 22/12" in Vietnam time. Empty when the seats are too old to rely on, as in shownAvailability. */
export function seatsCheckedLabel(combo: Pick<Combo, 'seatsCheckedAt' | 'seatsFreshHours'>, now: Date): string {
  const checked = combo.seatsCheckedAt ? Date.parse(combo.seatsCheckedAt) : NaN
  if (!Number.isFinite(checked) || now.getTime() - checked > combo.seatsFreshHours * 3_600_000) return ''
  const [, month, day, time] = /^\d+-(\d+)-(\d+)T(\d+:\d+)/.exec(new Date(checked + 7 * 3_600_000).toISOString())!
  return `${time}, ${day}/${month}`
}

/** Dates a visitor can still ask for: open, and far enough ahead for the tickets to be issued. */
export const bookableDepartures = (combo: Pick<Combo, 'departures' | 'bookingCutoffDays'>, today: string) =>
  combo.departures.filter((d) => d.isOpen && d.departureDate >= addDays(today, combo.bookingCutoffDays))

export function priceFrom(prices: Prices, band?: string): number | undefined {
  if (!band) return undefined
  const all = Object.values(prices).flatMap((bands) => (bands[band] === undefined ? [] : [bands[band]]))
  return all.length ? Math.min(...all) : undefined
}

export function comboPriceFrom(combo: Combo, today: string): { amount: number; classLabel?: string } | undefined {
  const band = adultBand(combo.ageBands)?.key
  if (!band) return undefined
  let best: { amount: number; classLabel?: string } | undefined
  for (const d of bookableDepartures(combo, today)) {
    if (d.availability === 'FULL') continue
    for (const c of combo.priceClasses) {
      const amount = d.prices[c.key]?.[band]
      if (amount !== undefined && (!best || amount < best.amount)) best = { amount, classLabel: c.label }
    }
  }
  return best
}

/** Total for the party, or the bands that have no price ("chưa gồm..."). */
export function estimate(prices: Record<string, number> | undefined, party: Record<string, number>, bands: AgeBand[]) {
  let total = 0
  const missing: string[] = []
  for (const b of bands) {
    const n = party[b.key] ?? 0
    if (!n) continue
    const price = prices?.[b.key]
    if (price === undefined) missing.push(b.label)
    else total += price * n
  }
  return { total, missing }
}

const DAYS = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy']
export const dayLabel = (iso: string) => `${DAYS[new Date(`${iso}T00:00:00Z`).getUTCDay()]} ${iso.slice(8, 10)}/${iso.slice(5, 7)}`
export const vnd = (n: number) => `${n.toLocaleString('de-DE')}đ`
export const thousands = (n: number) => Math.round(n / 1000).toLocaleString('de-DE')

/** Monday-first month grid: null = empty cell before day 1. */
export function monthGrid(month: string): (string | null)[] {
  const [y, m] = month.split('-').map(Number)
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return [...Array<null>(lead).fill(null), ...Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)]
}
