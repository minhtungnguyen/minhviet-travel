import type { SheetData } from '@/lib/ai-import/xlsx'
import type { AgeBand, DepartureRow, PriceClass, Prices } from '@/lib/scheduled-combos/schema'

/**
 * Supplier schedule (Excel / Google Sheet) → departure rows.
 *
 * Columns are found by their HEADER TEXT, never by position: in the supplier's
 * own file the "giờ bay" and "SHCB" columns swap places between two tabs, and
 * the Villa column sits in a different spot in each. Like finding a shop by its
 * sign, not by "third door on the left".
 *
 * A row is kept only when it has a date pair and, for flight combos, the
 * outbound flight. Doubtful rows carry warnings (a person must tick them);
 * the rest is reported with the reason, never guessed.
 */

export type ParsedRow = DepartureRow & { where: string; warnings: string[] }
export type ParseResult = {
  sheets: { name: string; rows: number }[]
  rows: ParsedRow[]
  pastRows: number
  skipped: { where: string; reason: string }[]
}
export type ParseOptions = {
  priceClasses: PriceClass[]
  ageBands: AgeBand[]
  /** Text found in the tab name or its first rows, e.g. "HAN PQC HAN". */
  sourceMatch?: string
  /** Flight combos need a flight number. */
  needsFlight: boolean
  /** ISO date in Vietnam; earlier departures are dropped. */
  today: string
}

/** Lower case, no accents, single spaces. */
export const plain = (text: string) =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/\s+/g, ' ').trim()

const pad = (n: number) => String(n).padStart(2, '0')
const iso = (y: number, m: number, d: number): string | null => {
  const date = new Date(Date.UTC(y, m - 1, d))
  return date.getUTCMonth() === m - 1 && date.getUTCDate() === d ? `${y}-${pad(m)}-${pad(d)}` : null
}
const fullYear = (y: string) => (y.length === 2 ? 2000 + Number(y) : Number(y))

/** "31/12-03/01/27" → 2026-12-31, 2027-01-03. */
export function parseDateRange(text: string): { departureDate: string; returnDate: string } | null {
  const m = /(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?\s*[-–—]\s*(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})(?!\d)/.exec(text)
  if (!m) return null
  const [d1, m1, d2, m2] = [m[1], m[2], m[4], m[5]].map(Number)
  const y2 = fullYear(m[6])
  // Only the return year is written: the trip crosses New Year when the departure month is later.
  const y1 = m[3] ? fullYear(m[3]) : m1 > m2 ? y2 - 1 : y2
  const departureDate = iso(y1, m1, d1)
  const returnDate = iso(y2, m2, d2)
  return departureDate && returnDate ? { departureDate, returnDate } : null
}

/**
 * Ages in a price header: ">11", "6-11", "2-5", "từ 6 tuổi". Excel silently
 * turns "6-11" into the date 11/06/2026, so that form is read back as 6–11.
 */
export function parseAges(header: string): { from: number; to: number } | null {
  const h = plain(header)
  const date = /^(\d{2})\/(\d{2})\/\d{4}$/.exec(h)
  if (date) return { from: Number(date[2]), to: Number(date[1]) }
  const range = /(\d{1,2})\s*-\s*<?\s*(\d{1,2})/.exec(h)
  if (range) return { from: Number(range[1]), to: Number(range[2]) }
  const open = /(?:>|tu)\s*(\d{1,2})/.exec(h)
  return open ? { from: Number(open[1]), to: 200 } : null
}

/** Amounts are written in thousand VND ("4.690") or in full. Null = empty or not a clean number. */
export function parseMoney(text: string): number | null {
  const t = text.trim()
  if (!/^\d{1,3}(?:[.,\s]?\d{3})*$|^\d+$/.test(t)) return null
  const n = Number(t.replace(/\D/g, ''))
  if (!n) return null
  return n < 100_000 ? n * 1000 : n
}

const parseCount = (text: string) => (/^-?\d[\d.]*$/.test(text.trim()) ? Number(text.replace(/\./g, '')) : null)
const FLIGHT = /^[A-Z0-9]{2}\d{2,4}$/
const parseClock = (text: string) => {
  const m = /^(\d{1,2})\s*[:h]\s*(\d{2})?/i.exec(text.trim())
  return m && Number(m[1]) < 24 && Number(m[2] ?? 0) < 60 ? `${pad(Number(m[1]))}:${pad(Number(m[2] ?? 0))}` : undefined
}

type Columns = {
  outTime?: number
  outCode?: number
  backTime?: number
  backCode?: number
  seats?: number
  weekday?: number
  firstFlight: number
  prices: { col: number; classKey: string; bandKey: string }[]
}

function findHeader(rows: string[][]): number {
  return rows.slice(0, 15).findIndex((cells) => {
    const text = cells.map(plain)
    return text.some((t) => t.startsWith('thoi gian')) && text.some((t) => t.includes('gia combo'))
  })
}

export function readColumns(top: string[], sub: string[], opts: Pick<ParseOptions, 'priceClasses' | 'ageBands'>): Columns {
  const width = Math.max(top.length, sub.length)
  const cols: Columns = { firstFlight: width, prices: [] }
  let group = ''
  let open: string[] = []
  let lastWasShared = false
  for (let c = 0; c < width; c++) {
    if (top[c]?.trim()) {
      group = plain(top[c])
      lastWasShared = lastWasShared || group.includes('gia combo')
    }
    // A block merged downwards repeats its text in the second row.
    const second = plain(sub[c] ?? '') === group ? '' : (sub[c] ?? '')
    const s = plain(second)
    if (group === 'thu') cols.weekday = c
    if (group.includes('chieu di') || group.includes('chieu ve')) {
      cols.firstFlight = Math.min(cols.firstFlight, c)
      const out = group.includes('chieu di')
      if (s.startsWith('gio')) cols[out ? 'outTime' : 'backTime'] = c
      if (s.includes('shcb') || s.includes('so hieu')) cols[out ? 'outCode' : 'backCode'] = c
    }
    if (group.startsWith('con lai sau tam giu')) cols.seats ??= c
    if (!group.includes('gia combo')) continue

    const ages = parseAges(second)
    if (!ages) continue
    const words = `${s} ${top[c]?.trim() || !s ? group : groupHint(group)}`
    const cls = opts.priceClasses.find((p) => p.match.some((m) => s.includes(plain(m)))) ?? (ages.to === 200 ? opts.priceClasses.find((p) => p.match.some((m) => words.includes(plain(m)))) : undefined)
    if (cls) {
      // A new class right after child columns starts a new block; several classes in a row share the child columns that follow.
      if (lastWasShared) open = []
      open.push(cls.key)
      lastWasShared = false
    } else if (ages.to === 200) {
      // Adult price of a class nobody described: leave it out rather than guess.
      open = []
      lastWasShared = false
      continue
    } else {
      lastWasShared = true
    }
    const targets = cls ? [cls.key] : open
    for (const classKey of targets) {
      for (const band of opts.ageBands) {
        const covered = band.minAge >= ages.from && (ages.to === 200 || band.maxAge <= ages.to)
        if (covered && !cols.prices.some((p) => p.classKey === classKey && p.bandKey === band.key)) cols.prices.push({ col: c, classKey, bandKey: band.key })
      }
    }
  }
  return cols
}
const groupHint = (group: string) => group.replace('gia combo', '')

const WEEKDAYS = ['cn', 't2', 't3', 't4', 't5', 't6', 't7']
const weekdayOf = (isoDate: string) => WEEKDAYS[new Date(`${isoDate}T00:00:00Z`).getUTCDay()]

export const rowKey = (r: Pick<DepartureRow, 'departureDate' | 'returnDate' | 'outboundCode' | 'returnCode'>) =>
  [r.departureDate, r.returnDate, r.outboundCode, r.returnCode].join('|')

export function parseSchedule(sheets: SheetData[], opts: ParseOptions): ParseResult {
  const result: ParseResult = { sheets: [], rows: [], pastRows: 0, skipped: [] }
  const match = opts.sourceMatch ? plain(opts.sourceMatch) : ''

  for (const sheet of sheets) {
    const head = findHeader(sheet.rows)
    if (head < 0) continue
    const title = plain([sheet.name, ...sheet.rows.slice(0, head).flat()].join(' '))
    if (match && !title.includes(match)) continue

    const cols = readColumns(sheet.rows[head], sheet.rows[head + 1] ?? [], opts)
    let count = 0
    let previous: string | undefined
    for (let i = head + 2; i < sheet.rows.length; i++) {
      const cells = sheet.rows[i]
      const cell = (c?: number) => (c === undefined ? '' : (cells[c] ?? '').trim())
      const lead = cells.slice(0, cols.firstFlight).join(' ')
      const outboundCode = cell(cols.outCode).toUpperCase().replace(/\s/g, '')
      const returnCode = cell(cols.backCode).toUpperCase().replace(/\s/g, '')
      const range = parseDateRange(lead)
      const seats = parseCount(cell(cols.seats))
      if (!range) {
        // Totals and notes carry no date and no flight; a half-filled row is worth reporting.
        const single = /(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?/.exec(lead)
        if (single && (seats ?? 0) > 0) result.skipped.push({ where: `${sheet.name}: "${lead.trim()}"`, reason: `Chỉ có một ngày, không rõ ngày đi hay về (còn ${seats} chỗ)` })
        continue
      }
      // Rows are in date order: a jump of half a year means the year was mistyped ("28/10-31/10/27" in the 2026 tab).
      const jump = previous !== undefined && Date.parse(range.departureDate) - Date.parse(previous) > 150 * 86_400_000
      if (!jump) previous = range.departureDate
      if (range.departureDate < opts.today) {
        result.pastRows++
        continue
      }
      const where = `${sheet.name}: ${lead.replace(/\s+/g, ' ').trim()}${outboundCode ? `, ${outboundCode}/${returnCode || '?'}` : ''}`
      if (range.returnDate < range.departureDate) {
        result.skipped.push({ where, reason: 'Ngày về trước ngày đi' })
        continue
      }
      // The supplier sometimes sells dates before the return flight is fixed: kept, but a person must look.
      if (opts.needsFlight && !(FLIGHT.test(outboundCode) && (returnCode === '' || FLIGHT.test(returnCode)))) {
        result.skipped.push({ where, reason: 'Thiếu hoặc sai số hiệu chuyến bay' })
        continue
      }

      const warnings: string[] = []
      if (jump) warnings.push('Năm có thể ghi nhầm: dòng này lệch xa các dòng bên cạnh')
      if (opts.needsFlight && !returnCode) warnings.push('File chưa ghi chuyến bay về')
      const written = plain(cell(cols.weekday) || lead).match(/\b(cn|t[2-7])\s*-\s*(cn|t[2-7])\b/)
      if (written && (written[1] !== weekdayOf(range.departureDate) || written[2] !== weekdayOf(range.returnDate))) {
        warnings.push(`File ghi thứ "${written[0].toUpperCase()}" nhưng ngày này là ${weekdayOf(range.departureDate).toUpperCase()}-${weekdayOf(range.returnDate).toUpperCase()}`)
      }
      const prices: Prices = {}
      for (const p of cols.prices) {
        const raw = cell(p.col)
        if (!raw) continue
        const amount = parseMoney(raw)
        if (amount === null || amount < 300_000 || amount > 100_000_000) {
          if (raw !== '0') warnings.push(`Giá "${raw}" đọc không chắc, để trống`)
          continue
        }
        ;(prices[p.classKey] ??= {})[p.bandKey] = amount
      }
      // A class without its adult price cannot be sold: leave the whole class as "Liên hệ".
      const oldest = [...opts.ageBands].sort((a, b) => b.minAge - a.minAge)[0]?.key
      for (const classKey of Object.keys(prices)) if (oldest && prices[classKey][oldest] === undefined) delete prices[classKey]
      if (seats === null) warnings.push('Không đọc được số chỗ còn')
      else if (seats < 0) warnings.push(`Số chỗ còn là số âm (${seats}), tính là hết chỗ`)

      count++
      result.rows.push({
        ...range,
        outboundCode: opts.needsFlight ? outboundCode : '',
        outboundTime: parseClock(cell(cols.outTime)),
        returnCode: opts.needsFlight ? returnCode : '',
        returnTime: parseClock(cell(cols.backTime)),
        prices,
        seats: seats === null ? undefined : Math.max(0, seats),
        where,
        warnings: [...new Set(warnings)],
      })
    }
    if (cols.prices.length === 0) result.skipped.push({ where: sheet.name, reason: 'Không nhận ra cột giá nào. Kiểm tra "Chữ nhận biết trong file" của các hạng giá' })
    result.sheets.push({ name: sheet.name, rows: count })
  }

  // Same flights on the same dates twice: keep the row that has prices; two different prices need a person.
  const byKey = new Map<string, ParsedRow>()
  for (const row of result.rows) {
    const k = rowKey(row)
    const first = byKey.get(k)
    if (!first) {
      byKey.set(k, row)
      continue
    }
    const keep = Object.keys(first.prices).length ? first : row
    const other = keep === first ? row : first
    if (Object.keys(other.prices).length && JSON.stringify(other.prices) !== JSON.stringify(keep.prices)) keep.warnings.push('Có hai dòng cùng chuyến bay nhưng khác giá, đang lấy dòng đầu')
    else keep.warnings.push('Có hai dòng cùng chuyến bay, đang lấy số chỗ của dòng có giá')
    byKey.set(k, keep)
  }
  result.rows = [...byKey.values()].sort((a, b) => rowKey(a).localeCompare(rowKey(b)))
  return result
}
