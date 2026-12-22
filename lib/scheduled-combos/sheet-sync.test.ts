import { describe, expect, it } from 'vitest'
import type { ComboDeparture, DepartureRow, ImportChange, Prices } from '@/lib/scheduled-combos/schema'
import type { ParsedRow, ParseResult } from '@/lib/scheduled-combos/sheet-parser'
import { FULL_READ_MS, newlyWaiting, notYetDeclined, planSheetSync, sameWaiting, sheetIdFrom, type PriceSync, type SyncPlan, unchangedSince } from '@/lib/scheduled-combos/sheet-sync'

const TODAY = '2026-12-22'
const day = (n: number) => new Date(Date.UTC(2027, 0, n)).toISOString().slice(0, 10)
const price = (adult: number): Prices => ({ h3: { adult } })
const row = (n: number, over: Partial<ParsedRow> = {}): ParsedRow => ({
  departureDate: day(n), returnDate: day(n + 3), outboundCode: '9G1209', outboundTime: '08:00', returnCode: '9G1218', returnTime: '18:00', prices: price(4_000_000), seats: 20, where: '', warnings: [], ...over,
})
const bare = ({ departureDate, returnDate, outboundCode, outboundTime, returnCode, returnTime, prices, seats }: ParsedRow): DepartureRow => ({ departureDate, returnDate, outboundCode, outboundTime, returnCode, returnTime, prices, seats })
const live = (n: number, over: Partial<ComboDeparture> = {}): ComboDeparture => {
  return { ...bare(row(n)), id: String(n), availability: 'OPEN', isOpen: true, ...over }
}
const file = (rows: ParsedRow[]): ParseResult => ({ sheets: [{ name: 'Q1', rows: rows.length }], rows, pastRows: 0, skipped: [] })
const days = Array.from({ length: 30 }, (_, i) => i + 1)
const good = (p: SyncPlan) => {
  if (!p.ok) throw new Error(p.error)
  return p
}
const plan = (rows: ParsedRow[], current: ComboDeparture[], mode: PriceSync = 'NEW_ONLY') => planSheetSync(file(rows), current, TODAY, mode)
/** The 30 usual days, with day 1 replaced. */
const with1 = (over: Partial<ParsedRow>) => days.map((n) => (n === 1 ? row(1, over) : row(n)))
const current = days.map((n) => live(n))

describe('planSheetSync', () => {
  it('writes only the seats that changed', () => {
    const p = good(plan(with1({ seats: 3 }), current))
    expect(p.apply).toHaveLength(1)
    expect(p.apply[0]).toMatchObject({ do: ['SEATS'], row: { departureDate: day(1), seats: 3 } })
    expect(p.waiting).toEqual([])
    expect(p.published).toEqual([])
  })

  it('puts new dates up with their price, unless every price waits', () => {
    const rows = [...days, 31].map((n) => row(n))
    expect(good(plan(rows, current))).toMatchObject({ apply: [{ do: ['INSERT'] }], waiting: [], counts: { newDates: 1 } })
    expect(good(plan(rows, current, 'NONE'))).toMatchObject({ apply: [], waiting: [{ kinds: ['NEW'] }] })
  })

  it('a date without a price goes up in every mode: it shows "Liên hệ"', () => {
    const rows = [...days.map((n) => row(n)), row(31, { prices: {} })]
    expect(good(plan(rows, current, 'NONE')).apply).toMatchObject([{ do: ['INSERT'] }])
  })

  it('fills a price that was empty, but lets a changed price wait while its seats go through', () => {
    const empty = [live(1, { prices: {} }), ...current.slice(1)]
    expect(good(plan(days.map((n) => row(n)), empty)).apply).toMatchObject([{ do: ['PRICE'] }])

    const p = good(plan(with1({ prices: price(4_200_000), seats: 5 }), current))
    expect(p.apply).toMatchObject([{ do: ['SEATS'] }])
    expect(p.waiting).toMatchObject([{ kinds: ['PRICE'], before: { prices: price(4_000_000) } }])
  })

  it('a removed price is a change, not a fill', () => {
    const p = good(plan(with1({ prices: {} }), current))
    expect(p.apply).toEqual([])
    expect(p.waiting).toHaveLength(1)
  })

  it('ALL lets a normal change through and still stops a jump over 30%', () => {
    expect(good(plan(with1({ prices: price(4_200_000) }), current, 'ALL')).apply).toMatchObject([{ do: ['PRICE'] }])
    const jump = good(plan(with1({ prices: price(9_000_000) }), current, 'ALL'))
    expect(jump.apply).toEqual([])
    expect(jump.waiting[0].warnings.length).toBeGreaterThan(0)
  })

  it('stops a new price far from the usual one (a digit too many)', () => {
    const p = good(plan([...days.map((n) => row(n)), row(31, { prices: price(40_000_000) })], current))
    expect(p.apply).toEqual([])
    expect(p.waiting[0].warnings).toContain('Giá lệch xa giá thường gặp của cùng hạng')
  })

  it('a date that left the sheet becomes sold out once, and comes back with its seats', () => {
    const rows = days.slice(1).map((n) => row(n))
    expect(good(plan(rows, current)).apply).toMatchObject([{ do: ['SEATS'], row: { departureDate: day(1), seats: 0 } }])
    const soldOut = [live(1, { seats: 0 }), ...current.slice(1)]
    expect(good(plan(rows, soldOut)).apply).toEqual([])
    expect(good(plan(days.map((n) => row(n)), soldOut)).apply).toMatchObject([{ do: ['SEATS'], row: { seats: 20 } }])
  })

  it('sold-out dates that left long ago do not add up to a "wrong file" alarm', () => {
    const old = Array.from({ length: 20 }, (_, i) => live(i + 40, { seats: 0 }))
    expect(plan(days.map((n) => row(n)), [...current, ...old]).ok).toBe(true)
  })

  it('leaves a date hidden by staff hidden, with its old price', () => {
    const p = good(plan(with1({ prices: price(4_200_000), seats: 9 }), [live(1, { isOpen: false }), ...current.slice(1)]))
    expect(p.apply).toMatchObject([{ do: ['SEATS'] }])
    expect(p.waiting).toEqual([])
  })

  it.each([
    ['no tab', { ...file([]), sheets: [] }],
    ['no dates', file([])],
    ['a third of the dates gone', file(days.slice(10).map((n) => row(n)))],
    ['the seats column moved', file(days.map((n) => row(n, { seats: undefined })))],
    ['the price columns moved', file(days.map((n) => row(n, { prices: price(1_000_000) })))],
  ])('writes nothing at all: %s', (_, parsed) => {
    expect(planSheetSync(parsed, current, TODAY, 'ALL').ok).toBe(false)
  })
})

describe('the waiting list', () => {
  const change = (n: number, to: number, from = 4_000_000): ImportChange => {
    const r = bare(row(n, { prices: price(to) }))
    return { key: String(n), kinds: ['PRICE'], row: r, before: { ...r, prices: price(from) }, warnings: [] }
  }
  it('does not ask again about a price a person turned down, until it moves again', () => {
    expect(notYetDeclined([change(1, 4_200_000), change(2, 4_200_000)], [change(1, 4_200_000)]).map((c) => c.key)).toEqual(['2'])
    expect(notYetDeclined([change(1, 4_300_000)], [change(1, 4_200_000)])).toHaveLength(1)
  })
  it('keeps the same list when only seats moved', () => {
    const a = change(1, 4_200_000)
    expect(sameWaiting([a], [{ ...a, row: { ...a.row, seats: 1 } }])).toBe(true)
    expect(sameWaiting([a], [{ ...a, row: { ...a.row, outboundTime: '09:00' } }])).toBe(false)
    expect(sameWaiting([a], [])).toBe(false)
    expect(newlyWaiting([a, change(2, 4_200_000)], [a]).map((c) => c.key)).toEqual(['2'])
  })
})

describe('sheetIdFrom', () => {
  const id = 'abcdefghijklmnopqrstuvwxyz_-0123'
  it('takes the id from a link and refuses other sites', () => {
    expect(sheetIdFrom(` https://docs.google.com/spreadsheets/d/${id}/edit?gid=1#gid=1 `)).toBe(id)
    expect(sheetIdFrom(id)).toBe(id)
    expect(sheetIdFrom(`https://evil.example/spreadsheets/d/${id}/edit`)).toBeNull()
    expect(sheetIdFrom('https://docs.google.com/spreadsheets/d/abc/../../x')).toBeNull()
  })
})

describe('unchangedSince', () => {
  const last = { print: 'a', at: 1000, counts: { rows: 30, newDates: 2, newPrices: 1, seats: 4, gone: 1, waiting: 3 } }
  it('reports nothing new for the same sheet, and keeps what still waits', () => {
    expect(unchangedSince(last, 'a', 2000, false)).toEqual({ rows: 30, newDates: 0, newPrices: 0, seats: 0, gone: 0, waiting: 3 })
  })
  it('asks for a full reading when the sheet changed, is old, failed or was never read', () => {
    expect(unchangedSince(last, 'b', 2000, false)).toBeUndefined()
    expect(unchangedSince(last, 'a', 1000 + FULL_READ_MS, false)).toBeUndefined()
    expect(unchangedSince(last, 'a', 2000, true)).toBeUndefined()
    expect(unchangedSince(undefined, 'a', 2000, false)).toBeUndefined()
  })
})
