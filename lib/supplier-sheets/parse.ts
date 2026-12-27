import type { LinkedSheet } from '@/lib/ai-import/xlsx'
import { daysBetween, type SheetDeparture, type SheetProgram } from '@/lib/supplier-sheets/model'

/**
 * A supplier's overview table → programmes with dated prices. Pure, tested.
 * Columns are found by their headings, so a supplier may order them freely.
 * A blank price stays blank ("chưa có giá"); a value merged over several rows
 * was already repeated by the workbook reader.
 */
export const fold = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/\s+/g, ' ').trim()

type Column = 'name' | 'duration' | 'transport' | 'month' | 'dates' | 'price' | 'com' | 'link' | 'note'
const HEADINGS: [Column, RegExp][] = [
  ['link', /^(link|file)\b/],
  ['name', /^(hanh trinh|cung duong|ten (tour|chuong trinh)|chuong trinh|tuyen|tour)\b/],
  ['dates', /^(ngay|lich) ?(kh\b|khoi hanh|di\b)|^khoi hanh/],
  ['duration', /^(thoi gian|so ngay|thoi luong)/],
  ['transport', /^(phuong tien|hang (hang khong|bay)|chuyen bay)/],
  ['month', /^thang\b/],
  ['com', /^(com\b|hoa hong|chiet khau)/],
  ['price', /^gia\b/],
  ['note', /^ghi chu/],
]

type Columns = Partial<Record<Column, number>>

function headerOf(cells: string[]): Columns | null {
  const found: Columns = {}
  cells.forEach((cell, i) => {
    const text = fold(cell)
    if (!text || text.length > 40) return
    const hit = HEADINGS.find(([key, re]) => found[key] === undefined && re.test(text))
    if (hit) found[hit[0]] = i
  })
  return found.name !== undefined && found.dates !== undefined && found.price !== undefined ? found : null
}

/** "7.990.000", "5.490k", "800K", "600" (nghìn) → đồng. `thousandsBelow`: a bare number under this is in thousands. */
export function money(text: string, thousandsBelow: number): number | undefined {
  const m = /(\d[\d.,\s]*)\s*(k\b|nghin|ngan|tr\b|trieu)?/.exec(fold(text))
  if (!m) return undefined
  const unit = m[2] ?? ''
  if (unit.startsWith('tr')) return Math.round(Number(m[1].replace(/\s/g, '').replace(',', '.')) * 1_000_000) || undefined
  const n = Number(m[1].replace(/\D/g, ''))
  if (!n) return undefined
  return unit || n < thousandsBelow ? n * 1000 : n
}

type Day = { day: number; month: number; year?: number }

const monthIn = (text: string): { month: number; year?: number } | null => {
  const m = /(?:\bthang|\bt)\s*(\d{1,2})(?:\s*[/.-]\s*(\d{4}))?/.exec(text) ?? /^(\d{1,2})(?:\s*[/.-]\s*(\d{4}))?$/.exec(text)
  return m && Number(m[1]) >= 1 && Number(m[1]) <= 12 ? { month: Number(m[1]), year: m[2] ? Number(m[2]) : undefined } : null
}

/** "2 (26 tết), 9 (M4 tết)", "30/08; 03/09", "Tháng 4: 15, 29", "Tối 18-19/2", "KM 16/2" → days. */
export function parseDays(raw: string, label: { month: number; year?: number } | null, endsToo: boolean): Day[] {
  let text = fold(raw)
    .replace(/\([^)]*\)?/g, ' ')
    // Clock times, counts and lunar days are not departure dates.
    .replace(/\b\d{1,2}\s*(?:h\b|h\d{2}|:\d{2}|g\d{2})/g, ' ')
    .replace(/\b\d+\s*(?:cho|khach|pax|xe|sao|slot)\b/g, ' ')
    .replace(/\b(?:mung|m|al)\s*\d{1,2}\b/g, ' ')
  // "NGÀY KH - KẾT THÚC": only the first date is a departure.
  if (endsToo) text = text.replace(/(\d{1,2})\s*(?:-|den)\s*\d{1,2}(\/\d{1,2}(?:\/\d{4})?)/g, '$1$2').replace(/(\d{1,2}\/\d{1,2}(?:\/\d{4})?)\s*(?:-|den)\s*\d{1,2}\/\d{1,2}(?:\/\d{4})?/g, '$1')
  let current = label
  const out: Day[] = []
  // Bare days waiting for the month written after them: "18, 19/2".
  let waiting: number[] = []
  for (const t of text.matchAll(/thang\s*(\d{1,2})(?:\s*\/\s*(\d{4}))?\s*:?|(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\/\s*(\d{4}|\d{2})\b)?|(\d{1,2})(?!\d)/g)) {
    if (t[1]) current = { month: Number(t[1]), year: t[2] ? Number(t[2]) : undefined }
    else if (t[3]) {
      const year = t[5] ? Number(t[5].length === 2 ? `20${t[5]}` : t[5]) : undefined
      for (const day of waiting) out.push({ day, month: Number(t[4]), year })
      waiting = []
      out.push({ day: Number(t[3]), month: Number(t[4]), year })
    } else if (current) out.push({ day: Number(t[6]), month: current.month, year: current.year })
    else waiting.push(Number(t[6]))
  }
  return out.filter((d) => d.month >= 1 && d.month <= 12 && d.day >= 1 && d.day <= new Date(Date.UTC(2028, d.month, 0)).getUTCDate())
}

const iso = (d: Day, year: number) => `${year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`

/** Lists keep a few passed months at the top; anything older is the next season. */
const PASSED_DAYS_MAX = 120

/** The first year in which this day is still ahead, or passed only a short while ago. */
function likelyYear(d: Day, today: string): number {
  const now = Number(today.slice(0, 4))
  return [now - 1, now].find((y) => daysBetween(iso(d, y), today) <= PASSED_DAYS_MAX) ?? now + 1
}

type Entry = { days: Day[]; /** A row that belongs to a month, not "Lễ", "Tết Tây", "Noel". */ inOrder: boolean; price?: number; com?: number; comNote?: string }

/** Gives every day its year: months run on through the rows, December → January is the next year. */
function dated(entries: Entry[], today: string, firstYear?: number): { departures: SheetDeparture[]; firstDay?: string } {
  const first = entries.flatMap((e) => e.days)[0]
  if (!first) return { departures: [] }
  let year = first.year ?? firstYear ?? likelyYear(first, today)
  const firstDay = iso(first, year)
  let month = first.month
  const byDate = new Map<string, SheetDeparture>()
  for (const entry of entries) {
    for (const day of entry.days) {
      let y = day.year ?? year
      if (day.year === undefined && month - day.month > 6) {
        // Holiday rows often stand at the end of the list: only roll over when this year's date has passed.
        if (entry.inOrder || iso(day, y) < today) y++
      }
      if (entry.inOrder || day.year !== undefined) {
        year = y
        month = day.month
      }
      const date = iso(day, y)
      const old = byDate.get(date)
      byDate.set(date, { date, price: entry.price ?? old?.price, com: entry.com ?? old?.com, comNote: entry.comNote ?? old?.comNote })
    }
  }
  return { departures: [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)), firstDay }
}

const keyOf = (name: string, duration?: string) => fold(`${name} ${duration ?? ''}`).replace(/[^a-z0-9]+/g, ' ').trim()

export type SheetReading = { ok: true; programs: SheetProgram[] } | { ok: false; error: string }

export function parseSupplierSheets(sheets: LinkedSheet[], today: string, previous: SheetProgram[] = []): SheetReading {
  const programs: SheetProgram[] = []
  const used = new Map<string, number>()
  let headers = 0

  for (const sheet of sheets) {
    let columns: Columns | null = null
    let endsToo = false
    let section: string | undefined
    let open: { cell: string; stt: string; program: Omit<SheetProgram, 'departures'>; entries: Entry[] } | null = null

    const close = () => {
      if (!open) return
      const { program, entries } = open
      const n = (used.get(program.key) ?? 0) + 1
      used.set(program.key, n)
      if (n > 1) program.key += ` #${n}`
      const before = previous.find((p) => p.key === program.key)
      const first = entries.flatMap((e) => e.days)[0]
      // Same first day as last time: same year, also when a finished list stays in the sheet for months.
      const sameStart = first && before?.firstDay?.slice(5) === iso(first, 2000).slice(5)
      let result = dated(entries, today, sameStart ? Number(before!.firstDay!.slice(0, 4)) : undefined)
      const text = (list: SheetDeparture[]) => list.map((d) => d.date.slice(5)).join()
      if (sameStart && result.departures.length && result.departures.at(-1)!.date < today && text(result.departures) !== text(before!.departures)) result = dated(entries, today)
      programs.push({ ...program, ...result })
      open = null
    }

    sheet.rows.forEach((cells, r) => {
      const header = headerOf(cells)
      if (header) {
        close()
        columns = header
        endsToo = /ket thuc|ngay ve/.test(fold(cells[header.dates!] ?? ''))
        headers++
        return
      }
      if (!columns) return
      const at = (c: Column) => (columns![c] === undefined ? '' : (cells[columns![c]!] ?? ''))
      const filled = cells.filter(Boolean)
      // A title across the table: "QUẢNG ĐÔNG".
      if (filled.length === 1 && !at('dates')) {
        close()
        section = filled[0].split('\n')[0].slice(0, 160)
        return
      }
      const cell = at('name')
      const stt = cells[0] ?? ''
      if (cell && (!open || open.cell !== cell || open.stt !== stt)) {
        close()
        const [name, ...rest] = cell.split('\n').map((l) => l.trim()).filter(Boolean)
        const duration = at('duration').replace(/\n/g, ' ') || undefined
        open = {
          cell,
          stt,
          program: { key: keyOf(cell, duration), name: name.slice(0, 200), remark: rest.join(' · ').slice(0, 300) || undefined, section, duration, transport: at('transport').replace(/\n/g, ' · ').slice(0, 300) || undefined, links: [], note: undefined },
          entries: [],
        }
      }
      if (!open) return
      const { program, entries } = open
      const url = columns.link === undefined ? undefined : sheet.links[r]?.[columns.link]
      if (url && /^https:\/\//.test(url) && !program.links.includes(cleanLink(url))) program.links.push(cleanLink(url))
      const note = at('note').replace(/\n/g, ' ')
      if (note && !program.note?.includes(note)) program.note = [program.note, note].filter(Boolean).join(' · ').slice(0, 500)

      const label = monthIn(fold(at('month')))
      const days = parseDays(at('dates'), label, endsToo)
      if (!days.length) return
      const price = money(at('price'), 100_000)
      const comText = at('com').replace(/\n/g, ' ')
      // "NL: 700k. TE: 600k": the adult one counts, the whole text is kept.
      const com = money(comText.replace(/^.*?\bNL\b\s*:?/i, ''), 10_000)
      const plain = /^[\d.,\s]+(k|đ|vnd|vnđ)?$/i.test(comText)
      const sane = com !== undefined && (price === undefined || com < price / 2)
      entries.push({ days, inOrder: columns.month === undefined || label !== null, price, com: sane ? com : undefined, comNote: comText && !(plain && sane) ? comText.slice(0, 120) : undefined })
    })
    close()
  }

  if (!headers) return { ok: false, error: 'Chưa nhận ra bảng: cần một dòng tiêu đề có cột Hành trình, Ngày khởi hành và Giá.' }
  if (!programs.some((p) => p.departures.length)) return { ok: false, error: 'Bảng không có ngày khởi hành nào đọc được.' }
  return { ok: true, programs }
}

/** Google adds sharing marks to the address; the file is the same without them. */
export function cleanLink(url: string): string {
  const doc = /^https:\/\/docs\.google\.com\/(document|spreadsheets|presentation)\/d\/([A-Za-z0-9_-]+)/.exec(url)
  return doc ? `https://docs.google.com/${doc[1]}/d/${doc[2]}/edit` : url.slice(0, 500)
}
