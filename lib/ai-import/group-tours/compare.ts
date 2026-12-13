import type { GroupTour } from '@/modules/group-tours/schemas/group-tour.schema'
import type { ImportTour } from '@/lib/group-tours/import-format'
import { foldAccents } from '@/lib/ai-import/text'

/**
 * Compares an AI draft with a tour already entered by hand (the answer
 * key). Used on the review screen ("So với tour đang có") and to measure
 * accuracy on the 18 hand-entered tours before AI Import is trusted.
 */

export type CompareRow = { field: string; expected: string; got: string; ok: boolean }
export type CompareResult = {
  rows: CompareRow[]
  dates: { expected: number; got: number; matched: number; missing: string[]; extra: string[] }
  prices: { compared: number; matched: number; wrong: { date: string; expected: number; got: number | undefined }[] }
  /** Share of checked items that match, 0–1. */
  score: number
}

const money = (n: number | undefined) => (typeof n === 'number' ? `${n.toLocaleString('vi-VN')}đ` : '—')
const list = (items: string[] | undefined) => (items ?? []).join(', ') || '—'

function words(text: string) {
  return new Set(foldAccents(text).split(/[^a-z0-9]+/).filter((w) => w.length > 1))
}

/** Share of the expected name's words found in the draft name. */
export function nameOverlap(expected: string, got: string) {
  const a = words(expected)
  if (a.size === 0) return 1
  const b = words(got)
  return [...a].filter((w) => b.has(w)).length / a.size
}

function sameSet(a: string[] = [], b: string[] = []) {
  const fa = new Set(a.map(foldAccents))
  const fb = new Set(b.map(foldAccents))
  return fa.size === fb.size && [...fa].every((x) => fb.has(x))
}

export function compareWithExisting(got: ImportTour, expected: GroupTour, today?: string): CompareResult {
  const rows: CompareRow[] = []
  const row = (field: string, e: string, g: string, ok: boolean) => rows.push({ field, expected: e, got: g, ok })

  row('Thị trường', expected.market, got.market, expected.market === got.market)
  row('Tên', expected.name, got.name, nameOverlap(expected.name, got.name) >= 0.6)
  row('Số ngày / đêm', `${expected.durationDays}N${expected.durationNights}Đ`, `${got.durationDays}N${got.durationNights}Đ`, expected.durationDays === got.durationDays && expected.durationNights === got.durationNights)
  row('Nơi khởi hành', list(expected.departureCities), list(got.departureCities), sameSet(expected.departureCities, got.departureCities))
  row('Phương tiện', list(expected.transportModes), list(got.transportModes), sameSet(expected.transportModes, got.transportModes))
  row('Số ngày lịch trình', String(expected.itinerary.length), String(got.itinerary.length), expected.itinerary.length === got.itinerary.length)

  // Dates: past dates in the answer key are ignored when `today` is given (the file may have been re-sent later).
  const keep = (d: string) => !today || d >= today
  const eDates = new Map(expected.departures.filter((d) => keep(d.departureDate)).map((d) => [d.departureDate, d]))
  const gDates = new Map(got.departures.filter((d) => keep(d.departureDate)).map((d) => [d.departureDate, d]))
  const matched = [...eDates.keys()].filter((d) => gDates.has(d))
  const missing = [...eDates.keys()].filter((d) => !gDates.has(d))
  const extra = [...gDates.keys()].filter((d) => !eDates.has(d))
  row('Ngày khởi hành', `${eDates.size} ngày`, `${gDates.size} ngày, khớp ${matched.length}`, missing.length === 0 && extra.length === 0)

  const wrong: CompareResult['prices']['wrong'] = []
  let compared = 0
  for (const date of matched) {
    const e = eDates.get(date)!
    const g = gDates.get(date)!
    if (typeof e.priceAdult !== 'number') continue
    compared++
    if (e.priceAdult !== g.priceAdult) wrong.push({ date, expected: e.priceAdult, got: g.priceAdult })
  }
  row('Giá người lớn theo ngày', `${compared} giá`, wrong.length ? `sai ${wrong.length}: ${wrong.map((w) => `${w.date} ${money(w.got)} (đúng ${money(w.expected)})`).join('; ')}` : `đúng ${compared}`, wrong.length === 0)

  const eRec = expected.recurrence
  const gRec = got.recurrence
  if (eRec || gRec) {
    const describe = (r?: typeof eRec) => (r ? `${r.pattern}${r.weekdays.length ? ` [${r.weekdays.join(',')}]` : ''} ${money(r.priceAdult)}` : '—')
    row('Lịch lặp', describe(eRec), describe(gRec), eRec?.pattern === gRec?.pattern && sameSet(eRec?.weekdays.map(String), gRec?.weekdays.map(String)) && eRec?.priceAdult === gRec?.priceAdult)
  }
  if (expected.priceOptions.length || got.priceOptions.length) {
    const ePrices = expected.priceOptions.map((o) => o.priceAdult).filter((n): n is number => typeof n === 'number').sort()
    const gPrices = got.priceOptions.map((o) => o.priceAdult).filter((n): n is number => typeof n === 'number').sort()
    row('Giá theo hạng khách sạn', ePrices.map(money).join(', ') || '—', gPrices.map(money).join(', ') || '—', ePrices.join() === gPrices.join())
  }
  const firstChild = (t: { departures: { priceChildNote?: string; priceChild?: number }[]; recurrence?: { priceChildNote?: string; priceChild?: number } }) =>
    t.departures[0]?.priceChildNote ?? (t.departures[0]?.priceChild !== undefined ? money(t.departures[0]?.priceChild) : undefined) ?? t.recurrence?.priceChildNote ?? '—'
  const eChild = firstChild(expected)
  const gChild = firstChild(got)
  row('Giá trẻ em', eChild, gChild, (eChild.match(/\d+/g) ?? []).join() === (gChild.match(/\d+/g) ?? []).join())

  const checks = rows.length + matched.length + compared - 2 // the two aggregate rows are counted through their items
  const good = rows.filter((r) => r.ok && r.field !== 'Ngày khởi hành' && r.field !== 'Giá người lớn theo ngày').length + matched.length + (compared - wrong.length)
  const total = checks + missing.length + extra.length
  return {
    rows,
    dates: { expected: eDates.size, got: gDates.size, matched: matched.length, missing, extra },
    prices: { compared, matched: compared - wrong.length, wrong },
    score: total > 0 ? good / total : 1,
  }
}

/** The hand-entered tour that most looks like this draft (same market, closest name, same length preferred). */
export function bestMatch(draft: { market: string; name: string; durationDays: number; slug?: string; code?: string }, tours: GroupTour[]): GroupTour | null {
  let best: { tour: GroupTour; score: number } | null = null
  for (const tour of tours) {
    if (tour.market !== draft.market) continue
    if (draft.code && tour.code && draft.code.toLowerCase() === tour.code.toLowerCase()) return tour
    const score = nameOverlap(tour.name, draft.name) + nameOverlap(draft.name, tour.name) + (tour.durationDays === draft.durationDays ? 0.5 : 0)
    if (!best || score > best.score) best = { tour, score }
  }
  return best && best.score >= 0.9 ? best.tour : null
}
