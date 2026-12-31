import type { GroupTourCost } from '@/lib/group-tour-costs/schema'
import { formatVnd } from '@/lib/group-tours/derive'
import { percentOf } from '@/lib/group-tours/pricing'
import { costOf, upcoming, type SheetProgram } from '@/lib/supplier-sheets/model'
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
  /** Table price minus Com, saved together with an approved price. */
  cost?: number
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
  const doubt = program.stopped ? 'Nhà cung cấp đã chuyển tour này sang mục dừng bán. Web đang ghi "Hết chỗ" cho các ngày còn lại.' : doubtfulLink(forLink, program, today)
  // Another country's dates and prices must not be one click away from the website.
  if (namesDiffer(tour.name, program)) return { doubt, rows: [], unpriced: 0 }

  const web = new Map(tour.departures.map((d) => [d.departureDate, d]))
  const ahead = upcoming(program, today)
  const rows: ReviewRow[] = []
  let unpriced = 0
  for (const d of ahead) {
    const { date, price } = d
    // Not clear in their own words: a person asks first, then it is typed in by hand.
    if (d.check) continue
    const on = web.get(date)
    if ((on && !live(on)) || (price !== undefined && (price === on?.priceAdult || price === kept[date]))) continue
    if (price === undefined) {
      if (!on) unpriced++
      continue
    }
    const from = on?.priceAdult ? on : nearest(tour, date)
    const ref: Prices = { adult: from?.priceAdult, child: from?.priceChild, infant: from?.priceInfant }
    const off = ref.adult ? Math.abs(price - ref.adult) / ref.adult : 0
    rows.push({ date, kind: on ? 'PRICE' : 'NEW', web: on?.priceAdult, sheet: price, cost: costOf(d), ref, suggested: pricesFor(price, ref), far: off > FAR, near: on?.priceAdult !== undefined && off < NEAR })
  }
  const inSheet = new Set(ahead.map((d) => d.date))
  for (const d of ahead.length || program.stopped ? tour.departures : []) {
    if (d.departureDate >= today && live(d) && !inSheet.has(d.departureDate) && kept[d.departureDate] !== 'GONE') rows.push({ date: d.departureDate, kind: 'GONE', web: d.priceAdult, ref: {}, suggested: {}, far: false, near: false })
  }
  return { doubt, rows: rows.sort((a, b) => a.date.localeCompare(b.date)), unpriced }
}

export const sameRow = (a: Pick<ReviewRow, 'date' | 'kind' | 'web' | 'sheet'>, b: Pick<ReviewRow, 'date' | 'kind' | 'web' | 'sheet'>) => a.date === b.date && a.kind === b.kind && a.web === b.web && a.sheet === b.sheet

const plusDays = (date: string, days: number) => new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10)

/** The dates to write for what was approved; everything not about price stays as staff set it. */
export function approvedDepartures(tour: ReviewTour, approvals: Approval[], program?: SheetProgram): GroupTourDeparture[] {
  return approvals.map(({ date, kind, prices }) => {
    const on = tour.departures.find((d) => d.departureDate === date)
    const next = { priceAdult: prices.adult, priceChild: prices.child, priceInfant: prices.infant }
    if (on) return kind === 'GONE' ? { ...on, status: 'CANCELLED' as const } : { ...on, ...next }
    const like = nearest(tour, date)
    const dayNote = program?.departures.find((d) => d.date === date)?.dayNote
    return {
      departureDate: date,
      returnDate: like?.returnDate && plusDays(date, dayNumber(like.returnDate) - dayNumber(like.departureDate)),
      ...next,
      priceChildNote: like?.priceChildNote,
      priceInfantNote: like?.priceInfantNote,
      singleSupplement: like?.singleSupplement,
      status: 'OPEN' as const,
      ...(dayNote && { note: dayNote }),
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

// Giá vốn -----------------------------------------------------------------------

/** Marks a cost that came from the table: the next table may renew it. A cost saved by hand has no such note and is never replaced. */
export const COST_FROM_SHEET = 'Theo bảng nhà cung cấp'
export type CostRow = {
  date: string
  /** Table price minus Com, adults only (owner 28/12/2026): the table says nothing about children. */
  cost: number
  com: number
  comText: string
  /** Adult price on the website now. */
  web?: number
  /** Cost already kept for this date. */
  current?: number
  /** Typed by a person and different: shown, never replaced. */
  byHand: boolean
}

export function reviewCosts(tour: ReviewTour & { costs: GroupTourCost[] }, program: SheetProgram | undefined, today: string): CostRow[] {
  if (!program || namesDiffer(tour.name, program)) return []
  return upcoming(program, today).flatMap((d) => {
    const cost = costOf(d)
    const on = tour.departures.find((x) => x.departureDate === d.date)
    if (cost === undefined || cost <= 0 || !on?.id || !live(on)) return []
    const saved = tour.costs.find((c) => c.departureId === on.id)
    if (saved?.costAdult === cost) return []
    return [{ date: d.date, cost, com: d.com!, comText: d.comNote ?? `Com ${formatVnd(d.com!)} một khách người lớn`, web: on.priceAdult, current: saved?.costAdult, byHand: saved?.costAdult !== undefined && saved.note !== COST_FROM_SHEET }]
  })
}

/** What to save for those dates. Child, infant and single room stay as they are. */
export function costInputs(tour: ReviewTour & { costs: GroupTourCost[] }, rows: CostRow[]) {
  return rows.filter((r) => !r.byHand).map((r) => {
    const departureId = tour.departures.find((d) => d.departureDate === r.date)!.id!
    const saved = tour.costs.find((c) => c.departureId === departureId)
    return {
      departureId,
      costAdult: r.cost,
      costChild: saved?.costChild,
      costInfant: saved?.costInfant,
      costSingleSupplement: saved?.costSingleSupplement,
      commissionNote: saved?.commissionNote && saved.note !== COST_FROM_SHEET ? saved.commissionNote : r.comText,
      note: COST_FROM_SHEET,
    }
  })
}
