import { rowKey, type ParseResult } from '@/lib/scheduled-combos/sheet-parser'
import { nightsOf } from '@/lib/scheduled-combos/derive'
import type { ChangeKind, ComboDeparture, DepartureRow, ImportChange, ImportSummary, Prices } from '@/lib/scheduled-combos/schema'

/**
 * New file vs the schedule on the website → a list of changes for a person to
 * approve (owner 22/12/2026: "duyệt, giá chờ duyệt"). Like checking a delivery
 * note against the shelf before anything is put out for sale.
 */

/** A price that moves this much at once is more often a typo than a sale. */
export const BIG_PRICE_MOVE = 0.3
/** More than this share of the live dates vanishing at once = probably the wrong file. */
export const MANY_MISSING = 0.2

export const pricesEqual = (a: Prices, b: Prices) => {
  const flat = (p: Prices) => Object.entries(p).flatMap(([c, bands]) => Object.entries(bands).map(([k, v]) => `${c}.${k}=${v}`)).sort().join()
  return flat(a) === flat(b)
}

function bigMoves(before: Prices, after: Prices): string[] {
  const out: string[] = []
  for (const [c, bands] of Object.entries(after)) {
    for (const [k, v] of Object.entries(bands)) {
      const old = before[c]?.[k]
      if (old && Math.abs(v - old) / old > BIG_PRICE_MOVE) out.push(`Giá ${v > old ? 'tăng' : 'giảm'} ${Math.round((Math.abs(v - old) / old) * 100)}% so với giá đang có`)
    }
  }
  return [...new Set(out)].slice(0, 1)
}

/** The usual number of nights in the file, when nearly every row (95%) has it. */
function usualNights(rows: DepartureRow[]): number | undefined {
  const counts = new Map<number, number>()
  for (const r of rows) counts.set(nightsOf(r), (counts.get(nightsOf(r)) ?? 0) + 1)
  const [top] = [...counts].sort((a, b) => b[1] - a[1])
  return top && rows.length >= 20 && top[1] / rows.length >= 0.95 ? top[0] : undefined
}

const toRow = (d: DepartureRow): DepartureRow => ({
  departureDate: d.departureDate,
  returnDate: d.returnDate,
  outboundCode: d.outboundCode,
  outboundTime: d.outboundTime,
  returnCode: d.returnCode,
  returnTime: d.returnTime,
  prices: d.prices,
  seats: d.seats,
})

export function diffSchedule(parsed: ParseResult, current: ComboDeparture[], today: string): { changes: ImportChange[]; summary: ImportSummary } {
  const live = new Map(current.filter((d) => d.departureDate >= today).map((d) => [rowKey(d), d]))
  const changes: ImportChange[] = []
  let unchanged = 0
  const usual = usualNights(parsed.rows)

  for (const next of parsed.rows) {
    const key = rowKey(next)
    const old = live.get(key)
    live.delete(key)
    const row = toRow(next)
    const warnings = [...next.warnings]
    if (!old) {
      if (usual !== undefined && nightsOf(next) !== usual) warnings.push(`Hành trình ${nightsOf(next)} đêm, các ngày khác trong file là ${usual} đêm`)
      changes.push({ key, kinds: ['NEW'], row, warnings })
      continue
    }
    const kinds: ChangeKind[] = []
    if (!old.isOpen) kinds.push('REOPEN')
    if (!pricesEqual(old.prices, next.prices)) {
      kinds.push('PRICE')
      warnings.push(...bigMoves(old.prices, next.prices))
      if (Object.keys(old.prices).length && !Object.keys(next.prices).length) warnings.push('File không còn giá, web sẽ hiện "Liên hệ"')
    }
    if (old.seats !== next.seats) kinds.push('SEATS')
    if (old.outboundTime !== next.outboundTime || old.returnTime !== next.returnTime) kinds.push('TIME')
    if (kinds.length) changes.push({ key, kinds, row, before: toRow(old), warnings })
    else unchanged++
  }

  const openBefore = current.filter((d) => d.isOpen && d.departureDate >= today).length
  const gone = [...live.values()].filter((d) => d.isOpen)
  for (const d of gone) changes.push({ key: rowKey(d), kinds: ['MISSING'], row: toRow(d), before: toRow(d), warnings: [] })

  const alerts: string[] = []
  if (parsed.sheets.length === 0) alerts.push('Không tìm thấy tab nào của combo này trong file. Kiểm tra ô "Chữ nhận biết tab" hoặc file tải lên.')
  if (openBefore >= 5 && gone.length / openBefore > MANY_MISSING) alerts.push(`File thiếu ${gone.length} trên ${openBefore} ngày đang bán. Có thể nhầm file hoặc nhà cung cấp tách tab. Xem kỹ trước khi duyệt.`)
  const priced = changes.filter((c) => c.kinds.includes('PRICE') && c.warnings.length).length
  if (priced >= 5 && priced / Math.max(1, parsed.rows.length) > MANY_MISSING) alerts.push(`${priced} ngày có giá đổi bất thường. Có thể cột giá trong file đã đổi chỗ.`)

  return {
    changes: changes.sort((a, b) => a.key.localeCompare(b.key)),
    summary: { sheets: parsed.sheets, rowsRead: parsed.rows.length, pastRows: parsed.pastRows, unchanged, skipped: parsed.skipped.slice(0, 200), alerts },
  }
}

/** What is ticked when the review opens: everything clean; nothing when the file itself looks wrong. */
export const defaultTicked = (changes: ImportChange[], summary: Pick<ImportSummary, 'alerts'>) =>
  summary.alerts.length ? [] : changes.filter((c) => c.warnings.length === 0).map((c) => c.key)
