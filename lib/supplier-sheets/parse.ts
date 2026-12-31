import type { LinkedSheet } from '@/lib/ai-import/xlsx'
import { daysBetween, type SheetDeparture, type SheetProgram, type SheetSeats } from '@/lib/supplier-sheets/model'
import { looksLikeTourCodes, readDailySheet } from '@/lib/supplier-sheets/daily'
import { fold, money } from '@/lib/supplier-sheets/text'
import { rowSeats } from '@/lib/supplier-sheets/seats'

type Column = 'name' | 'duration' | 'transport' | 'month' | 'dates' | 'price' | 'com' | 'link' | 'note' | 'seats' | 'state' | 'check'
const HEADINGS: [Column, RegExp][] = [
  ['check', /^link check cho/],
  ['link', /^(link|file)\b/],
  ['name', /^(hanh trinh|cung duong|ten (tour|chuong trinh)|chuong trinh|tuyen|tour)\b/],
  ['dates', /^(ngay|lich) ?(kh\b|khoi hanh|di\b)|^khoi hanh/],
  ['duration', /^(thoi gian|so ngay|thoi luong|time$)/],
  ['transport', /^(phuong tien|hang (hang khong|bay)|chuyen bay)/],
  ['month', /^thang\b/],
  ['com', /^(com\b|hoa hong|chiet khau)/],
  ['price', /^gia\b/],
  ['note', /^ghi chu/],
  ['state', /^(tinh trang( cho| tour)?$|(so )?cho con|so cho (con|trong)|con (nhan|cho|lai|trong))/],
  ['seats', /^(so cho|tong (so )?cho|sl$|sl (cho|khach)|so luong|so khach)/],
]

type Columns = Partial<Record<Column, number>>

/** A long heading counts by its first line: "LINK CHƯƠNG TRÌNH⏎(Click vào link dưới để…)". */
const headingText = (cell: string) => ((text) => (text.length > 40 ? fold(cell.split('\n')[0]) : text))(fold(cell))

/** `hidden`: a seat count in a hidden column is an old one, nobody keeps it up to date. */
function headerOf(cells: string[], hidden: number[] = []): Columns | null {
  const found: Columns = {}
  let namesWithLink: number | undefined
  cells.forEach((cell, i) => {
    const text = headingText(cell)
    if (!text || text.length > 40) return
    const hit = HEADINGS.find(([key, re]) => found[key] === undefined && re.test(text))
    if (hit && !((hit[0] === 'state' || hit[0] === 'seats') && hidden.includes(i))) found[hit[0]] = i
    if (hit?.[0] === 'link' && /^link (chuong trinh|tour)\b/.test(text)) namesWithLink = i
  })
  // The programme's name is itself the link, there is no other name column.
  if (found.name === undefined && namesWithLink !== undefined) found.name = namesWithLink
  return found.name !== undefined && found.dates !== undefined && found.price !== undefined ? found : null
}

/** What the headings alone do not tell; read from the rows under them. */
type Table = { heading: string[]; columns: Columns; /** "93.900" = 93.900.000. */ inThousands: boolean; /** Seats stand under Com and Com under seats. */ swapped: boolean; /** No heading above them. */ unnamed: number[] }

const MONTH_ALONE = /^thang\s*\d{1,2}(\s*[/.-]\s*\d{4})?$/
const CLOSED_ALONE = /^(full|het cho|kin cho|dong)( (doan|cho))?$/
const digits = (text: string) => (/^[\d.,\s]+(đ|₫|vnd|vnđ)?$/i.test(text.trim()) ? Number(text.replace(/\D/g, '')) : undefined)

/** Seats and Com of one row: true = typed under each other's heading, false = right, undefined = cannot tell. */
function rowSwapped(state: string, com: string): boolean | undefined {
  const [s, c] = [digits(state), digits(com)]
  if (/\bcom\b/.test(fold(state))) return true
  if (s !== undefined && c !== undefined && state && com) {
    if (s >= 10_000 && c < 100) return true
    // Com in thousands: "200" beside "20" seats.
    if (s >= 100 && s < 1000 && s % 50 === 0 && c > 0 && c < 60) return true
    if (c >= 10_000 && s < 1000) return false
  }
  return undefined
}

function tableOf(rows: string[][], at: number, columns: Columns): Table {
  const end = rows.findIndex((cells, r) => r > at && headerOf(cells) !== null)
  const body = rows.slice(at + 1, end < 0 ? undefined : end)
  const column = (i?: number) => (i === undefined ? [] : body.map((cells) => cells[i] ?? '').filter(Boolean))
  const cols = { ...columns }
  const heading = rows[at]
  // One heading "KHỞI HÀNH" over two columns: "THÁNG 2" and "07, 14".
  const d = columns.dates!
  if (columns.month === undefined && !heading[d + 1]) {
    const months = body.filter((cells) => MONTH_ALONE.test(fold(cells[d] ?? '')) && /\d/.test(cells[d + 1] ?? ''))
    if (months.length > column(d).length / 2) {
      cols.month = d
      cols.dates = d + 1
    }
  }
  // Only when at least half of the prices are too small to be đồng: a day tour at 950.000 stays 950.000.
  const prices = column(columns.price).flatMap((c) => digits(c) ?? [])
  const inThousands = prices.length > 0 && prices.every((n) => n < 1_000_000) && prices.filter((n) => n < 100_000).length >= prices.length / 2
  const told = columns.state === undefined || columns.com === undefined ? [] : body.flatMap((cells) => rowSwapped(cells[columns.state!] ?? '', cells[columns.com!] ?? '') ?? [])
  const width = Math.max(heading.length, ...body.map((cells) => cells.length))
  return { heading, columns: cols, inThousands, swapped: told.length > 0 && told.every(Boolean), unnamed: Array.from({ length: width }, (_, i) => i).filter((i) => !heading[i] && i !== cols.dates) }
}

/** One cell with several full prices, by hotel class or an old and a new one: which one counts is a person's choice. */
function severalPrices(text: string): boolean {
  if (/\b(nl|te|nguoi lon|tre em|em be)\b/.test(fold(text))) return false
  return new Set((text.match(/(?<![\d.,])\d{1,3}(?:[.,]\d{3}){1,2}(?![\d.,]*\d)/g) ?? []).map((t) => t.replace(/\D/g, ''))).size > 1
}

type Day = { day: number; month: number; year?: number }

const monthIn = (text: string): { month: number; year?: number } | null => {
  const m = /(?:\bthang|\bt)\s*(\d{1,2})(?:\s*[/.-]\s*(\d{4}))?/.exec(text) ?? /^(\d{1,2})(?:\s*[/.-]\s*(\d{4}))?$/.exec(text)
  return m && Number(m[1]) >= 1 && Number(m[1]) <= 12 ? { month: Number(m[1]), year: m[2] ? Number(m[2]) : undefined } : null
}

const slashRuns = (text: string) => (text.match(/\d{1,2}(?:\s*\/\s*\d+)+/g) ?? []).map((r) => r.split('/').map(Number))

/**
 * "THÁNG 1: 3/10/11/17": here the slash separates days, not day and month.
 * Written out with commas, so that 3/10 does not become 3 October.
 */
function openSlashLists(text: string, hasMonth: boolean): string {
  const parts = text.split(/(?=\bthang\s*\d)/)
  const isDate = (r: number[]) => r[1] >= 1 && r[1] <= 12 && (r.length === 2 || (r.length === 3 && (r[2] >= 2000 || (r[2] >= 24 && r[2] <= 40))))
  const isList = parts.some((part) => {
    const month = /^thang\s*(\d{1,2})(?!\d)/.exec(part)
    const runs = slashRuns(month ? part.replace(/^thang\s*\d{1,2}(\s*\/\s*\d{4})?/, '') : part)
    if (runs.some((r) => !isDate(r))) return hasMonth || parts.length > 1 || Boolean(month)
    // "Tháng 2: 6/8" is the 6th and the 8th; "Tháng 2: 6/2" is one date.
    return Boolean(month) && runs.length > 0 && runs.every((r) => r[1] !== Number(month![1]) || (r.length === 3 && r[2] < 2000))
  })
  return isList ? text.replace(/(\d{1,2})\s*\/\s*(?=\d{1,2}(?!\d))/g, '$1, ') : text
}

/** "2 (26 tết), 9 (M4 tết)", "30/08; 03/09", "Tháng 4: 15, 29", "Tối 18-19/2", "THÁNG 1: 3/10/17" → days. */
export function parseDays(raw: string, label: { month: number; year?: number } | null, endsToo: boolean): Day[] {
  let text = fold(raw)
    .replace(/：/g, ':')
    .replace(/\([^)]*\)?/g, ' ')
    // Clock times, counts and lunar days are not departure dates.
    .replace(/(?<!thang\s*)\b\d{1,2}\s*(?:h\b|h\d{2}|:\d{2}|g\d{2})/g, ' ')
    .replace(/\b\d+\s*(?:cho|khach|pax|xe|sao|slot)\b/g, ' ')
    .replace(/\bthu\s*[2-7]\b(?!\s*\/)/g, ' ')
    .replace(/\b(?:mung|m|al)\s*\d{1,2}\b/g, ' ')
  // "NGÀY KH - KẾT THÚC": only the first date is a departure.
  if (endsToo) text = text.replace(/(\d{1,2})\s*(?:-|den)\s*\d{1,2}(\/\d{1,2}(?:\/\d{4})?)/g, '$1$2').replace(/(\d{1,2}\/\d{1,2}(?:\/\d{4})?)\s*(?:-|den)\s*\d{1,2}\/\d{1,2}(?:\/\d{4})?/g, '$1')
  // "29/10 - 03/11" alone: departure and return, whatever the heading says.
  text = text.replace(/^\s*(\d{1,2}\/\d{1,2}(?:\/\d{4})?)\s*[-–]\s*\d{1,2}\/\d{1,2}(?:\/\d{4})?\s*$/gm, '$1')
  text = openSlashLists(text, label !== null)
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
  return out.filter((d) => (d.year === undefined || (d.year >= 2024 && d.year <= 2040)) && d.month >= 1 && d.month <= 12 && d.day >= 1 && d.day <= new Date(Date.UTC(2028, d.month, 0)).getUTCDate())
}

const iso = (d: Day, year: number) => `${year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`

/** Lists keep a few passed months at the top; anything older is the next season. */
const PASSED_DAYS_MAX = 120

/** Suppliers write years when a list runs longer than this. */
const SEASON_DAYS_MAX = 330

/** The first year in which this day is still ahead, or passed only a short while ago. */
function likelyYear(d: Day, today: string): number {
  const now = Number(today.slice(0, 4))
  return [now - 1, now].find((y) => daysBetween(iso(d, y), today) <= PASSED_DAYS_MAX) ?? now + 1
}

type Entry = { days: Day[]; /** A row that belongs to a month, not "Lễ", "Tết Tây", "Noel". */ inOrder: boolean; price?: number; com?: number; comNote?: string; /** One per day. */ seats: (SheetSeats | undefined)[] }

/** Gives every day its year: months run on through the rows, December → January is the next year. */
function dated(entries: Entry[], today: string, firstYear?: number): { departures: SheetDeparture[]; firstDay?: string } {
  const first = entries.flatMap((e) => e.days)[0]
  if (!first) return { departures: [] }
  let year = first.year ?? firstYear ?? likelyYear(first, today)
  const firstDay = iso(first, year)
  let month = first.month
  const byDate = new Map<string, SheetDeparture>()
  for (const entry of entries) {
    for (const [i, day] of entry.days.entries()) {
      let y = day.year ?? year
      if (day.year === undefined && month - day.month > 6) {
        // Holiday rows often stand at the end of the list: only roll over when this year's date has passed.
        if (entry.inOrder || iso(day, y) < today) y++
      }
      // A second price group starts again at the first month: same season, not a year later.
      if (day.year === undefined && daysBetween(firstDay, iso(day, y)) > SEASON_DAYS_MAX) y--
      if (entry.inOrder || day.year !== undefined) {
        year = y
        month = day.month
      }
      const date = iso(day, y)
      const old = byDate.get(date)
      byDate.set(date, { date, price: entry.price ?? old?.price, com: entry.com ?? old?.com, comNote: entry.comNote ?? old?.comNote, ...((seats) => seats && { seats })(entry.seats[i] ?? old?.seats) })
    }
  }
  return { departures: [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date)), firstDay }
}

const keyOf = (name: string, duration?: string) => fold(`${name} ${duration ?? ''}`).replace(/[^a-z0-9]+/g, ' ').trim()

const nameOf = (line: string) => line.replace(/\.(docx?|pdf)$/i, '').trim()

const doubt = (program: Omit<SheetProgram, 'departures'>, text: string) => {
  if (!program.doubts?.includes(text)) program.doubts = [...(program.doubts ?? []), text].slice(0, 5)
}

/** Two rows of one name stay apart: by tab first, then by number. */
function freeKey(key: string, tab: string, used: Map<string, string>): string {
  const owner = used.get(key)
  let free = owner === undefined || owner === tab ? key : `${key} @${fold(tab)}`
  for (let n = 2; used.has(free); n++) free = `${key}${owner === tab ? '' : ` @${fold(tab)}`} #${n}`
  used.set(free, tab)
  return free
}

export type SheetReading = { ok: true; programs: SheetProgram[]; tabs: string[] } | { ok: false; error: string }

/**
 * A supplier's overview table → programmes with dated prices. Pure, tested.
 * Columns are found by their headings, so a supplier may order them freely.
 * A blank price stays blank ("chưa có giá"); a value merged over several rows
 * was already repeated by the workbook reader.
 */
export function parseSupplierSheets(sheets: LinkedSheet[], today: string, previous: SheetProgram[] = [], skippedTabs: string[] = []): SheetReading {
  const programs: SheetProgram[] = []
  const used = new Map<string, string>()
  const tabs: string[] = []

  const unreadTabs: string[] = []

  for (const sheet of sheets) {
    if (!sheet.rows.some((cells) => headerOf(cells))) {
      const daily = readDailySheet(sheet)
      if (!daily) {
        if (looksLikeTourCodes(sheet)) unreadTabs.push(sheet.name.slice(0, 100))
        continue
      }
      tabs.push(sheet.name.slice(0, 100))
      if (skippedTabs.includes(tabs.at(-1)!)) continue
      for (const p of daily) programs.push({ ...p, tab: sheets.length > 1 ? sheet.name.slice(0, 100) : undefined, key: freeKey(p.key, sheet.name, used), links: p.links.map(cleanLink) })
      continue
    }
    tabs.push(sheet.name.slice(0, 100))
    if (skippedTabs.includes(tabs.at(-1)!)) continue

    let columns: Columns | null = null
    let table: Table | null = null
    let endsToo = false
    let section: string | undefined
    type Group = { cell: string; stt: string; program: Omit<SheetProgram, 'departures'>; entries: Entry[] }
    let open: Group | null = null
    const groups: Group[] = []

    /** Without a column of links the name itself often carries the file. */
    const linkOf = (r: number) => (columns ? sheet.links[r]?.[columns.link ?? columns.name!] : undefined)

    /** Some suppliers number every date, not every programme: same name, same file, another date. */
    const continues = (o: Group, r: number) => {
      const url = linkOf(r)
      if (url && o.program.links.length && !o.program.links.includes(cleanLink(url))) return false
      const cells = sheet.rows[r]
      const days = parseDays(cells[columns!.dates!] ?? '', monthIn(fold(columns!.month === undefined ? '' : (cells[columns!.month] ?? ''))), endsToo)
      const seen = new Set(o.entries.flatMap((e) => e.days).map((d) => `${d.day}/${d.month}/${d.year}`))
      return days.length > 0 && !days.some((d) => seen.has(`${d.day}/${d.month}/${d.year}`))
    }

    /**
     * Lists sorted by date mix the rows of two tours: A, B, A, B. The later A
     * goes on with the first one. Only when every date has its year written:
     * without it the order of the rows is what tells the year.
     */
    const earlier = (cell: string, duration: string | undefined, r: number) => {
      const written = parseDays(sheet.rows[r][columns!.dates!] ?? '', null, endsToo)
      if (!written.length || written.some((d) => !d.year)) return undefined
      return groups.find((g) => g.cell === cell && g.program.duration === duration && g.program.section === section && g.entries.every((e) => e.days.every((d) => d.year)) && continues(g, r))
    }

    const finish = ({ program, entries }: Group) => {
      program.key = freeKey(program.key, sheet.name, used)
      const before = previous.find((p) => p.key === program.key)
      const first = entries.flatMap((e) => e.days)[0]
      // Same first day as last time: same year, also when a finished list stays in the sheet for months.
      const sameStart = first && before?.firstDay?.slice(5) === iso(first, 2000).slice(5)
      let result = dated(entries, today, sameStart ? Number(before!.firstDay!.slice(0, 4)) : undefined)
      const text = (list: SheetDeparture[]) => list.map((d) => d.date.slice(5)).join()
      if (sameStart && result.departures.length && result.departures.at(-1)!.date < today && text(result.departures) !== text(before!.departures)) result = dated(entries, today)
      // A date written with its year that is long gone: old seasons only make the list heavy.
      const written = new Set(entries.flatMap((e) => e.days).flatMap((d) => (d.year ? [iso(d, d.year)] : [])))
      const departures = result.departures.filter((d) => !written.has(d.date) || daysBetween(d.date, today) <= PASSED_DAYS_MAX)
      if (departures.length || !written.size) programs.push({ ...program, ...result, departures })
    }

    sheet.rows.forEach((cells, r) => {
      const header = headerOf(cells, sheet.hiddenColumns)
      if (header) {
        open = null
        table = tableOf(sheet.rows, r, header)
        columns = table.columns
        endsToo = /ket thuc|ngay ve/.test(fold(cells[header.dates!] ?? ''))
        return
      }
      if (!columns || !table) return
      const at = (c: Column) => (columns![c] === undefined ? '' : (cells[columns![c]!] ?? ''))
      // Headings merged over two rows stand there twice.
      if (cells.filter((c, i) => c && c === table!.heading[i]).length >= 3) return
      const filled = cells.filter(Boolean)
      // A title across the table: "QUẢNG ĐÔNG".
      if (filled.length === 1 && !at('dates')) {
        open = null
        section = filled[0].split('\n')[0].slice(0, 160)
        return
      }
      const cell = at('name')
      const stt = cells[0] ?? ''
      if (cell && (!open || open.cell !== cell || (open.stt !== stt && !continues(open, r)))) {
        const lines = cell.split('\n').map((l) => l.trim()).filter(Boolean)
        // "CHƯƠNG TRÌNH TẾT:" is a label, the route stands on the next line.
        if (lines.length > 1 && /^chuong trinh\b.*:$/.test(fold(lines[0]))) lines.push(lines.shift()!.replace(/\s*:$/, ''))
        const [name, ...rest] = lines
        const duration = at('duration').replace(/\n/g, ' ') || undefined
        const known = earlier(cell, duration, r)
        if (known) known.stt = stt
        open = known ?? {
          cell,
          stt,
          program: { key: keyOf(cell, duration), name: nameOf(name).slice(0, 200), tab: sheets.length > 1 ? sheet.name.slice(0, 100) : undefined, remark: rest.join(' · ').slice(0, 300) || undefined, section, duration, transport: at('transport').replace(/\n/g, ' · ').slice(0, 300) || undefined, links: [], note: undefined },
          entries: [],
        }
        if (!known) groups.push(open)
      }
      if (!open) return
      const { program, entries } = open
      // A "THÁNG 2" row between the dates has the name only.
      program.duration ??= at('duration').replace(/\n/g, ' ') || undefined
      const url = linkOf(r)
      if (url && /^https:\/\//.test(url) && !program.links.includes(cleanLink(url))) program.links.push(cleanLink(url))
      const note = at('note').replace(/\n/g, ' ')
      if (note && !program.note?.includes(note)) program.note = [program.note, note].filter(Boolean).join(' · ').slice(0, 500)

      const label = monthIn(fold(at('month')))
      const days = parseDays(at('dates'), label, endsToo)
      if (!days.length) return
      const several = severalPrices(at('price'))
      const price = several ? undefined : money(at('price'), table.inThousands ? 1_000_000 : 100_000)
      if (several) doubt(program, `Ô giá có nhiều mức, chưa lấy giá nào: ${at('price').replace(/\s+/g, ' ').slice(0, 160)}`)
      const swapped = rowSwapped(at('state'), at('com')) ?? table.swapped
      if (swapped) doubt(program, 'Họ ghi nhầm cột Com và cột số chỗ cho nhau, hệ thống đã đổi lại')
      const comText = at(swapped ? 'state' : 'com').replace(/\n/g, ' ')
      // "NL: 700k. TE: 600k": the adult one counts, the whole text is kept.
      const com = money(comText.replace(/^.*?\bNL\b\s*:?/i, ''), table.inThousands ? 100_000 : 10_000)
      const plain = /^[\d.,\s]+(k|đ|₫|vnd|vnđ)?$/i.test(comText)
      const sane = com !== undefined && com >= 10_000 && (price === undefined || com < price / 2)
      entries.push({ days, inOrder: columns.month === undefined || label !== null, price, com: sane ? com : undefined, comNote: comText && !(plain && sane) ? comText.slice(0, 120) : undefined, seats: rowSeats({ seats: at('seats'), state: [at(swapped ? 'com' : 'state') || at('check'), ...[at('check'), ...table.unnamed.map((i) => cells[i] ?? '')].filter((c) => CLOSED_ALONE.test(fold(c)))].filter(Boolean).slice(-1)[0] ?? '', date: at('dates') }, days.length) })
    })
    groups.forEach(finish)
  }

  if (!tabs.length) return { ok: false, error: 'Chưa nhận ra bảng: cần một dòng tiêu đề có cột Hành trình, Ngày khởi hành và Giá, hoặc cột Mã tour và Giá đại lý.' }
  for (const p of programs) if (p.daily) p.daily.table.unreadTabs = unreadTabs
  if (!programs.some((p) => p.daily || p.departures.length)) return { ok: false, error: 'Bảng không có ngày khởi hành nào đọc được.' }
  return { ok: true, programs, tabs }
}

/** Google adds sharing marks to the address; the file is the same without them. */
export function cleanLink(url: string): string {
  const doc = /^https:\/\/docs\.google\.com\/(document|spreadsheets|presentation)\/d\/([A-Za-z0-9_-]+)/.exec(url)
  return doc ? `https://docs.google.com/${doc[1]}/d/${doc[2]}/edit` : url.slice(0, 500)
}
