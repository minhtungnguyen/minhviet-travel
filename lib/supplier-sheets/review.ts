import { percentOf } from '@/lib/group-tours/pricing'
import { upcoming, type SheetProgram } from '@/lib/supplier-sheets/model'
import { doubtfulLink, namesDiffer } from '@/lib/supplier-sheets/seats'
import type { GroupTourDeparture } from '@/modules/group-tours/schemas/group-tour.schema'

/**
 * "Chờ duyệt lên web" (owner 28/12/2026): the supplier's table against the
 * tour as customers see it, not against yesterday's table, so an old
 * difference shows up too. Nothing reaches the website before a person
 * approves it. Pure, tested.
 */
export type Prices = { adult?: number; child?: number; infant?: number }
/** What staff chose to leave as it is: date → the table's price at that time, or 'GONE'. Another price asks again. */
export type Kept = Record<string, number | 'GONE'>
export type ReviewTour = { name: string; childPercent?: number; infantPercent?: number; departures: GroupTourDeparture[] }
export type ReviewRow = {
  date: string
  /** NEW: not on the website. PRICE: another adult price. GONE: no longer in the table. */
  kind: 'NEW' | 'PRICE' | 'GONE'
  /** Adult price on the website now. */
  web?: number
  /** Adult price in the table. */
  sheet?: number
  /** Prices of this date, or of the nearest date, that the child prices are worked out from. */
  ref: Prices
  suggested: Prices
  /** Far from the web price: read it twice. Not ticked beforehand. */
  far: boolean
  /** Next to nothing: staff rounding 35.900.000 to 35.990.000. Not ticked beforehand either. */
  near: boolean
}
export type Review = { doubt?: string; rows: ReviewRow[]; unpriced: number }
export type Approval = { date: string; kind: ReviewRow['kind']; web?: number; sheet?: number; prices: Prices }

const FAR = 0.2
const NEAR = 0.005
const live = (d: GroupTourDeparture) => d.status !== 'CANCELLED'
const dayNumber = (date: string) => Date.parse(date) / 86_400_000

/** The website's own price for that date, or the nearest date that has one: a Tết price for a Tết date. */
function nearest(tour: ReviewTour, date: string) {
  const away = (d: GroupTourDeparture) => Math.abs(dayNumber(d.departureDate) - dayNumber(date))
  return tour.departures.filter((d) => live(d) && d.priceAdult).sort((a, b) => away(a) - away(b))[0]
}

/** 90% of the old adult price stays 90% of the new one; an amount that is no whole percentage is a fixed price and stays. */
export function kidPrice(adult: number, ref: Prices, who: 'child' | 'infant'): number | undefined {
  const old = ref[who]
  if (old === undefined || !ref.adult) return old
  const percent = (old / ref.adult) * 100
  return Math.abs(percent - Math.round(percent)) < 0.05 ? percentOf(adult, Math.round(percent)) : old
}
export const pricesFor = (adult: number, ref: Prices): Prices => ({ adult, child: kidPrice(adult, ref, 'child'), infant: kidPrice(adult, ref, 'infant') })

export function reviewTour(tour: ReviewTour, program: SheetProgram | undefined, kept: Kept, today: string): Review {
  if (!program) return { doubt: 'Không còn thấy chương trình đã nối trong bảng. Chọn lại chương trình.', rows: [], unpriced: 0 }
  const forLink = { name: tour.name, dates: tour.departures.filter(live).map((d) => d.departureDate) }
  const doubt = doubtfulLink(forLink, program, today)
  // Another country's dates and prices must not be one click away from the website.
  if (namesDiffer(tour.name, program)) return { doubt, rows: [], unpriced: 0 }

  const web = new Map(tour.departures.map((d) => [d.departureDate, d]))
  const ahead = upcoming(program, today)
  const rows: ReviewRow[] = []
  let unpriced = 0
  for (const { date, price } of ahead) {
    const on = web.get(date)
    if ((on && !live(on)) || (price !== undefined && (price === on?.priceAdult || price === kept[date]))) continue
    if (price === undefined) {
      if (!on) unpriced++
      continue
    }
    const from = on?.priceAdult ? on : nearest(tour, date)
    const ref: Prices = { adult: from?.priceAdult, child: from?.priceChild, infant: from?.priceInfant }
    const off = ref.adult ? Math.abs(price - ref.adult) / ref.adult : 0
    rows.push({ date, kind: on ? 'PRICE' : 'NEW', web: on?.priceAdult, sheet: price, ref, suggested: pricesFor(price, ref), far: off > FAR, near: on?.priceAdult !== undefined && off < NEAR })
  }
  const inSheet = new Set(ahead.map((d) => d.date))
  for (const d of ahead.length ? tour.departures : []) {
    if (d.departureDate >= today && live(d) && !inSheet.has(d.departureDate) && kept[d.departureDate] !== 'GONE') rows.push({ date: d.departureDate, kind: 'GONE', web: d.priceAdult, ref: {}, suggested: {}, far: false, near: false })
  }
  return { doubt, rows: rows.sort((a, b) => a.date.localeCompare(b.date)), unpriced }
}

export const sameRow = (a: Pick<ReviewRow, 'date' | 'kind' | 'web' | 'sheet'>, b: Pick<ReviewRow, 'date' | 'kind' | 'web' | 'sheet'>) => a.date === b.date && a.kind === b.kind && a.web === b.web && a.sheet === b.sheet

const plusDays = (date: string, days: number) => new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10)

/** The dates to write for what was approved; everything not about price stays as staff set it. */
export function approvedDepartures(tour: ReviewTour, approvals: Approval[]): GroupTourDeparture[] {
  return approvals.map(({ date, kind, prices }) => {
    const on = tour.departures.find((d) => d.departureDate === date)
    const next = { priceAdult: prices.adult, priceChild: prices.child, priceInfant: prices.infant }
    if (on) return kind === 'GONE' ? { ...on, status: 'CANCELLED' as const } : { ...on, ...next }
    const like = nearest(tour, date)
    return {
      departureDate: date,
      returnDate: like?.returnDate && plusDays(date, dayNumber(like.returnDate) - dayNumber(like.departureDate)),
      ...next,
      priceChildNote: like?.priceChildNote,
      priceInfantNote: like?.priceInfantNote,
      singleSupplement: like?.singleSupplement,
      status: 'OPEN' as const,
    }
  })
}

/** Kept rows, and approved ones whose price staff changed: both are decisions the table must not ask about again. Past dates go. */
export function nextKept(kept: Kept, keep: Pick<ReviewRow, 'date' | 'kind' | 'sheet'>[], approvals: Approval[], today: string): Kept {
  const next: Kept = Object.fromEntries(Object.entries(kept).filter(([date]) => date >= today))
  for (const r of keep) next[r.date] = r.kind === 'GONE' ? 'GONE' : r.sheet!
  for (const a of approvals) if (a.kind !== 'GONE' && a.sheet !== undefined && a.prices.adult !== a.sheet) next[a.date] = a.sheet
  return next
}
