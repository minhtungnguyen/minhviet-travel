import { diffSchedule, pricesEqual } from '@/lib/scheduled-combos/diff'
import { rowKey, type ParseResult } from '@/lib/scheduled-combos/sheet-parser'
import type { ComboDeparture, DepartureRow, ImportChange, ImportSummary, Prices } from '@/lib/scheduled-combos/schema'

/**
 * Google Sheet → website without a person (owner 22/12/2026: "Tự lên giá ngày
 * mới"). Seats, flight times and new dates go straight through; what may happen
 * to prices depends on `priceSync`. Pure rules, no network and no database.
 */
export const PRICE_SYNCS = ['NEW_ONLY', 'NONE', 'ALL'] as const
export type PriceSync = (typeof PRICE_SYNCS)[number]

export type SyncStep = 'INSERT' | 'PRICE' | 'TIME' | 'SEATS'
export type SyncChange = { do: SyncStep[]; row: DepartureRow; before?: DepartureRow }
export type SyncCounts = { rows: number; newDates: number; newPrices: number; seats: number; gone: number; waiting: number }
export type SyncPlan =
  | { ok: false; error: string }
  | { ok: true; apply: SyncChange[]; /** Dates and prices that went up by themselves, kept as history. */ published: ImportChange[]; waiting: ImportChange[]; summary: ImportSummary; counts: SyncCounts }

/**
 * The sheet is read every 15 minutes but often has not changed. Then only the
 * "checked at" time is saved, instead of loading every date and the history
 * again (the database plan limits how much may be downloaded in a month). A
 * full comparison still runs every two hours, in case someone edited a date in
 * the admin, and right after any failed reading.
 */
export const FULL_READ_MS = 2 * 3600_000
export type LastRead = { print: string; at: number; counts: SyncCounts }
export function unchangedSince(last: LastRead | undefined, print: string, now: number, hasError: boolean): SyncCounts | undefined {
  if (!last || hasError || last.print !== print || now - last.at >= FULL_READ_MS) return undefined
  return { ...last.counts, newDates: 0, newPrices: 0, seats: 0, gone: 0 }
}

/** A new price this far from the usual one for the same class and age is more likely a slipped column or digit. */
export const ODD_PRICE = { below: 0.4, above: 2.5 }

const cells = (p: Prices) => Object.entries(p).flatMap(([c, bands]) => Object.entries(bands).map(([b, v]) => [`${c}.${b}`, v] as const))

/** Every price already on the website stays the same; the file only fills empty cells. */
const onlyFills = (before: Prices, after: Prices) => cells(before).every(([k, v]) => cells(after).some(([k2, v2]) => k2 === k && v2 === v))

const middle = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]

function usualPrices(rows: DepartureRow[]) {
  const lists = new Map<string, number[]>()
  for (const r of rows) for (const [k, v] of cells(r.prices)) lists.set(k, [...(lists.get(k) ?? []), v])
  return new Map([...lists].map(([k, v]) => [k, middle(v)]))
}

export function planSheetSync(parsed: ParseResult, current: ComboDeparture[], today: string, priceSync: PriceSync): SyncPlan {
  if (parsed.sheets.length === 0) return { ok: false, error: 'Không tìm thấy tab của combo này trong bảng. Nhà cung cấp có thể đã đổi tên tab hoặc tiêu đề.' }
  if (parsed.rows.length === 0) return { ok: false, error: 'Bảng không còn ngày khởi hành nào sắp tới.' }

  // A date that left the sheet earlier already shows "Hết chỗ": not news on every run.
  const inFile = new Set(parsed.rows.map(rowKey))
  const known = current.filter((d) => inFile.has(rowKey(d)) || d.seats !== 0)
  const { changes, summary } = diffSchedule(parsed, known, today)
  if (summary.alerts.length) return { ok: false, error: summary.alerts[0] }

  const lostSeats = changes.filter((c) => c.before?.seats !== undefined && c.row.seats === undefined).length
  if (lostSeats >= 5 && lostSeats / parsed.rows.length > 0.2) return { ok: false, error: `Không đọc được số chỗ của ${lostSeats} ngày. Có thể cột "Còn lại" đã đổi chỗ.` }

  const live = known.filter((d) => cells(d.prices).length > 0)
  const usual = usualPrices(live.length >= 20 ? live : parsed.rows)
  const odd = (before: Prices, after: Prices) =>
    cells(after).some(([k, v]) => {
      const [cls, band] = k.split('.')
      const normal = usual.get(k)
      return before[cls]?.[band] !== v && normal !== undefined && (v < normal * ODD_PRICE.below || v > normal * ODD_PRICE.above)
    })

  const apply: SyncChange[] = []
  const published: ImportChange[] = []
  const waiting: ImportChange[] = []
  const counts: SyncCounts = { rows: parsed.rows.length, newDates: 0, newPrices: 0, seats: 0, gone: 0, waiting: 0 }

  for (const change of changes) {
    const { kinds, row, before } = change
    if (kinds.includes('MISSING')) {
      // Shown as "Hết chỗ", not hidden: when the supplier puts the date back, its seats come back too.
      apply.push({ do: ['SEATS'], row: { ...row, seats: 0 }, before })
      counts.gone++
      continue
    }
    const priced = cells(row.prices).length > 0
    const warnings = priced && odd(before?.prices ?? {}, row.prices) ? [...change.warnings, 'Giá lệch xa giá thường gặp của cùng hạng'] : change.warnings
    const clean = warnings.length === 0

    if (kinds.includes('NEW')) {
      if (!clean || (priced && priceSync === 'NONE')) {
        waiting.push({ ...change, warnings })
        continue
      }
      apply.push({ do: ['INSERT'], row })
      published.push(change)
      counts.newDates++
      continue
    }

    const steps: SyncStep[] = []
    if (kinds.includes('SEATS')) {
      steps.push('SEATS')
      counts.seats++
    }
    if (kinds.includes('TIME')) steps.push('TIME')
    // A date staff has hidden: its price waits until they show it again.
    if (kinds.includes('PRICE') && !kinds.includes('REOPEN')) {
      const fills = onlyFills(before?.prices ?? {}, row.prices)
      if (clean && (priceSync === 'ALL' || (priceSync === 'NEW_ONLY' && fills))) {
        steps.push('PRICE')
        published.push({ ...change, kinds: ['PRICE'] })
        counts.newPrices++
      } else {
        waiting.push({ ...change, kinds: ['PRICE'], warnings })
      }
    }
    if (steps.length) apply.push({ do: steps, row, before })
  }
  counts.waiting = waiting.length
  return { ok: true, apply, published, waiting, summary, counts }
}

const samePrice = (a: ImportChange, b: ImportChange) => a.key === b.key && pricesEqual(a.row.prices, b.row.prices) && pricesEqual(a.before?.prices ?? {}, b.before?.prices ?? {})

/** Drops what a person has already looked at and turned down, so nobody is asked twice about the same price. */
export const notYetDeclined = (waiting: ImportChange[], declined: ImportChange[]) => waiting.filter((w) => !declined.some((d) => samePrice(w, d)))

/** Same dates, prices and flight times as the list already waiting: keep that list and stay quiet. */
export const sameWaiting = (a: ImportChange[], b: ImportChange[]) =>
  a.length === b.length && a.every((x) => b.some((y) => samePrice(x, y) && x.row.outboundTime === y.row.outboundTime && x.row.returnTime === y.row.returnTime))

export const newlyWaiting = (now: ImportChange[], previous: ImportChange[]) => now.filter((x) => !previous.some((y) => samePrice(x, y)))

/** The id inside a pasted Google Sheet link (or the bare id); null when it is neither. */
export function sheetIdFrom(text: string): string | null {
  const t = text.trim()
  const id = /^https:\/\/docs\.google\.com\/spreadsheets\/d\/([A-Za-z0-9_-]{20,100})(?:[/?#]|$)/.exec(t)?.[1] ?? t
  return /^[A-Za-z0-9_-]{20,100}$/.test(id) ? id : null
}
