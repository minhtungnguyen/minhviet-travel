import type { SheetDeparture, SheetProgram } from '@/lib/supplier-sheets/model'
import { fold, money } from '@/lib/supplier-sheets/text'

/**
 * "Danh sách chữ": a supplier who types the schedule into a Google Doc
 * instead of a table (owner 31/12/2026). Read by rules, no AI:
 *   ☘ tên tour
 *   🚩 Tháng 2: 20, 25 👉 14.990k
 *   ⚡ Link chương trình + link
 *   SẢN PHẨM DỪNG BÁN: everything below is no longer sold
 * What a rule cannot take as written is never guessed: it goes into `doubts`
 * with the supplier's own line, and that date is not offered for approval.
 * Pure, tested.
 */
export type TextListResult = { ok: true; programs: SheetProgram[]; tabs: string[] } | { ok: false; error: string }

export const LIST_TAB = 'Danh sách tour'
const NAME = '☘'
const PRICE = '👉'
const DATES = '🚩'
const CHANGED = 'Danh sách đổi cách ghi: hệ thống không còn nhận ra tên tour (☘), ngày (🚩) và giá (👉). Hệ thống giữ bản cũ, cần xem lại danh sách.'

const HOLIDAY = /\btet\b|gio to|\ble\b|quoc khanh|giang sinh|noel|thong nhat|lao dong|\b(mung|m)\s*\d/
const WEEKDAYS = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy']
const DOC_ID = /docs\.google\.com\/document\/d\/([\w-]{20,100})/g
/** A list still shows dates that just left: "Tháng 12" read in January is last month, not next winter. */
const LOOK_BACK_DAYS = 60

/** Google Docs page → lines of text. A link keeps its address, also when its text says something else. */
export function docHtmlToText(html: string): string {
  const entity: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', '#39': "'" }
  const decode = (s: string) => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (all, e: string) => entity[e] ?? (/^#x/i.test(e) ? String.fromCodePoint(parseInt(e.slice(2), 16)) : e.startsWith('#') ? String.fromCodePoint(Number(e.slice(1))) : all))
  return html
    .replace(/<(script|style|head)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (_, href: string, text: string) => {
      const url = decode(href)
      const target = /[?&]q=([^&]+)/.exec(url)?.[1]
      const ids = [...(target ? safeDecode(target) : url).matchAll(DOC_ID)].map((m) => m[1])
      return ids.length && !ids.some((id) => text.includes(id)) ? `${text} https://docs.google.com/document/d/${ids[0]}/edit ` : text
    })
    .replace(/<(br|\/p|\/li|\/tr|\/h\d|\/div)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .split('\n')
    .map((l) => decode(l).replace(/[\u00a0\ufe0f\u200b]/g, ' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n')
}

function safeDecode(s: string) {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
const exists = (date: string) => new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) === date
function dateOf(day: number, month: number, year: number | undefined, today: string): string | undefined {
  if (month < 1 || month > 12 || day < 1 || day > 31) return undefined
  const from = new Date(Date.parse(today) - LOOK_BACK_DAYS * 86_400_000).toISOString().slice(0, 10)
  const now = Number(today.slice(0, 4))
  const found = year ? iso(year, month, day) : [now - 1, now, now + 1].map((y) => iso(y, month, day)).find((d) => d >= from)
  return found && !Number.isNaN(Date.parse(found)) && exists(found) ? found : undefined
}

/** "MÙNG 1 TẾT" → "Mùng 1 Tết" */
const holidayText = (raw: string) => {
  const text = raw.replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase().replace(/(^|[^\p{L}])tết/gu, '$1Tết')
  return text ? text[0].toUpperCase() + text.slice(1) : undefined
}

/** "Thứ 3, Thứ 4 hàng tuần" → {2, 3}; "Thứ 7 đến thứ 4 tuần sau" → {6, 0, 1, 2, 3}. */
export function weekdaysOf(text: string): Set<number> {
  const t = fold(text).replace(/chu nhat|\bcn\b/g, 'thu 8')
  const range = /thu\s*([2-8])\s*(?:den|-|toi)\s*thu\s*([2-8])/.exec(t)
  const day = (n: string) => (Number(n) - 1) % 7
  if (range) {
    const out = new Set<number>()
    for (let d = day(range[1]); ; d = (d + 1) % 7) {
      out.add(d)
      if (d === day(range[2])) return out
    }
  }
  return new Set([...t.matchAll(/thu\s*([2-8])/g)].map((m) => day(m[1])))
}

type Line = { departures: SheetDeparture[]; doubts: string[] }

/** One line "🚩 Tháng 2 (Tết âm): 04/02 (28 Tết), 06/02 👉 8.990k". */
export function readDateLine(raw: string, weekdays: Set<number>, today: string): Line {
  const line = raw.replace(/\s+/g, ' ').trim().slice(0, 400)
  const doubts: string[] = []
  const at = line.indexOf(PRICE)
  const before = (at < 0 ? line : line.slice(0, at)).replaceAll(DATES, ' ').replaceAll('：', ':').replace(/[\s:]+$/, '')
  const after = at < 0 ? '' : line.slice(at + PRICE.length)

  const amounts = [...fold(after).matchAll(/\d[\d.,]*\s*(?:k\b|tr\b|trieu|d\b|dong)/g)].map((m) => money(m[0], 100_000))
  let price = amounts.length ? amounts[0] : money(after.replace(/\(.*$/, ''), 100_000)
  if (new Set(amounts).size > 1) {
    doubts.push(`Một dòng có nhiều giá: “${line}”`)
    price = undefined
  } else if (price === undefined || price < 500_000 || price > 1_000_000_000) {
    doubts.push(`Chưa đọc được giá: “${line}”`)
    price = undefined
  }

  // The label ends at the last colon that is not inside brackets.
  const flat = before.replace(/\([^)]*\)?/g, (m) => ' '.repeat(m.length))
  const colon = flat.lastIndexOf(':')
  let label = colon < 0 ? '' : before.slice(0, colon)
  let body = colon < 0 ? before : before.slice(colon + 1)
  const month = /th[aá]ng\s*(\d{1,2})(?:\s*\/\s*(\d{4}))?/i.exec(before.normalize('NFC'))
  if (colon < 0 && month) {
    label = month[0]
    body = before.replace(month[0], ' ')
  }

  const rest = body.replace(/\([^)]*\)?/g, ' ')
  if (/\d\s*[-–]\s*\d/.test(rest) || /\d\s*(?:den|toi)\s*\d/.test(fold(rest))) return { departures: [], doubts: [`Ghi khoảng ngày, chưa rõ từng ngày: “${line}”`] }

  const bracket = [...label.matchAll(/\(([^)]*)\)?/g)].map((m) => m[1]).find((t) => HOLIDAY.test(fold(t)))
  const words = label.replace(/\([^)]*\)?/g, ' ').replace(/th[aá]ng\s*\d{1,2}(\s*\/\s*\d{4})?/gi, ' ').replace(/[:,]/g, ' ')
  const inBody = body.replace(/\([^)]*\)?|\d{1,2}(\s*\/\s*\d+)*|[,;.]/g, ' ')
  const holiday = [bracket, words, inBody].find((t) => t && HOLIDAY.test(fold(t)))

  const departures: SheetDeparture[] = []
  // "mùng 1 Tết" outside brackets is not the 1st.
  const dates = body.replace(/\([^)]*\)?|m[uù]ng\s*\d+(\s*t[eế]t)?|\d+\s*(th[aá]ng ch[aạ]p|t[eế]t)/gi, (t) => (t.startsWith('(') ? t : ' '))
  for (const m of dates.matchAll(/(\d{1,2})(?:\s*\/\s*(\d{1,2}))?(?:\s*\/\s*(\d{4}))?\s*(\([^)]*\)?)?/g)) {
    const own = m[2] ? Number(m[2]) : month ? Number(month[1]) : undefined
    if (own === undefined) {
      doubts.push(`Không ghi tháng nên chưa rõ ngày nào: “${line}”`)
      break
    }
    const date = dateOf(Number(m[1]), own, m[3] ? Number(m[3]) : month?.[2] ? Number(month[2]) : undefined, today)
    if (!date) {
      doubts.push(`Không có ngày ${m[1]}/${own}: “${line}”`)
      continue
    }
    const note = m[4] && HOLIDAY.test(fold(m[4])) ? holidayText(m[4]) : holiday && holidayText(holiday)
    const d: SheetDeparture = { date, price, line, ...(note && { dayNote: note.slice(0, 60) }) }
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay()
    const wrongMonth = m[2] && month && Number(m[2]) !== Number(month[1])
    if (price === undefined) d.check = 'Chưa đọc được giá'
    else if (wrongMonth) d.check = `Dòng ghi tháng ${Number(month![1])} nhưng ngày là ${m[1]}/${m[2]}`
    else if (weekdays.size && !note && !weekdays.has(weekday)) d.check = `${date.slice(8)}/${date.slice(5, 7)} là ${WEEKDAYS[weekday]}, họ ghi khởi hành ${[...weekdays].map((w) => WEEKDAYS[w]).join(', ')}`
    if (d.check && price !== undefined) doubts.push(`${d.check}: “${line}”`)
    departures.push(d)
  }
  if (!departures.length && !doubts.some((d) => !d.startsWith('Chưa đọc được giá'))) doubts.push(`Chưa đọc được ngày: “${line}”`)
  return { departures, doubts }
}

type Block = { name: string; remark?: string; stopped: boolean; departures: SheetDeparture[]; doubts: string[]; links: string[]; notes: string[]; rule?: string; weekdays: Set<number> }

/** Two prices for one date: neither is right until a person says so. */
function oneEach(block: Block): SheetDeparture[] {
  const byDate = new Map<string, SheetDeparture>()
  for (const d of block.departures) {
    const old = byDate.get(d.date)
    if (!old) byDate.set(d.date, d)
    else if (old.price !== d.price) {
      const check = `${d.date.slice(8)}/${d.date.slice(5, 7)} có hai giá`
      block.doubts.push(`${check}: “${old.line}” và “${d.line}”`)
      byDate.set(d.date, { date: d.date, check, line: [old.line, d.line].join(' | ').slice(0, 800), dayNote: old.dayNote ?? d.dayNote })
    }
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date))
}

const looksLikeRoute = (line: string) => /\s[-–]\s/.test(line) && line === line.toUpperCase() && line.length > 12

export function parseTextList(text: string, today: string): TextListResult {
  const blocks: Block[] = []
  let current: Block | undefined
  let heading: string | undefined
  let stopped = false
  let dateLines = 0
  let readLines = 0
  const start = (name: string, more: Partial<Block> = {}) => {
    current = { name: name.replace(/\s+/g, ' ').replace(/^[\s\-–:]+|[\s\-–:]+$/g, '').slice(0, 300), stopped, departures: [], doubts: [], links: [], notes: [], weekdays: new Set(), ...more }
    blocks.push(current)
    heading = undefined
    return current
  }

  for (const raw of text.split('\n')) {
    const line = raw.replace(/\s+/g, ' ').trim()
    const plain = fold(line)
    if (!line) continue
    if (/^\W*san pham (tam )?dung ban/.test(plain)) {
      stopped = true
      current = undefined
      continue
    }
    if (line.includes(NAME)) {
      start(line.replaceAll(NAME, ' '))
      continue
    }
    const ids = [...line.matchAll(DOC_ID)].map((m) => m[1])
    if (ids.length) {
      for (const id of ids) {
        const link = `https://docs.google.com/document/d/${id}/edit`
        if (current && !current.links.includes(link)) current.links.push(link)
      }
      continue
    }
    if (line.includes(PRICE) || (line.includes(DATES) && /\d/.test(line.replace(/thứ\s*\d/gi, '')) && !weekdaysOf(line).size)) {
      dateLines++
      // They forgot the ☘: these dates must not go into the tour above.
      if (heading && (!current || current.links.length)) start(heading, { doubts: [`Dòng tên tour thiếu dấu ☘: “${heading}”`] })
      if (!current) continue
      const read = readDateLine(line, current.weekdays, today)
      if (read.departures.length && !read.doubts.length) readLines++
      current.departures.push(...read.departures)
      current.doubts.push(...read.doubts)
      continue
    }
    if (current && /khoi hanh/.test(plain)) {
      const days = weekdaysOf(line)
      if (days.size) {
        current.weekdays = days
        current.rule = line.replace(/^[^\p{L}]+/u, '')
      }
      continue
    }
    if (current && /^nhap canh/.test(plain)) {
      // The same ☘ then lists the tour the other way round, with its own file and dates.
      if (current.links.length) start(current.name, { remark: line, stopped: current.stopped })
      else current.remark = line
      continue
    }
    if (/^⚡|^\W*(link|lich)\b/.test(plain)) continue
    if (current && !current.links.length) {
      const note = line.replace(/^[✔✓\s]+/u, '')
      if (!current.notes.includes(note)) current.notes.push(note)
      continue
    }
    if (looksLikeRoute(line)) heading = line
  }

  if (!blocks.length || !dateLines || readLines < dateLines * 0.6) return { ok: false, error: CHANGED }

  // "Tour giờ chót" repeats a tour of the list below: the same file is one tour.
  const merged: Block[] = []
  for (const b of blocks.sort((x, y) => Number(x.stopped) - Number(y.stopped))) {
    const same = b.links.length ? merged.find((m) => b.links.every((l) => m.links.includes(l)) || m.links.every((l) => m.links.length && b.links.includes(l))) : undefined
    if (!same) merged.push(b)
    else if (same.stopped === b.stopped) {
      same.departures.push(...b.departures)
      same.doubts.push(...b.doubts)
      same.links = [...new Set([...same.links, ...b.links])]
      if (!same.notes.length) same.notes = b.notes
      same.rule ??= b.rule
    }
  }

  const seen = new Map<string, number>()
  const programs = merged.map((b): SheetProgram => {
    const base = fold([b.name, b.remark].filter(Boolean).join(' ')).replace(/[#@]/g, ' ').slice(0, 500)
    const n = (seen.get(base) ?? 0) + 1
    seen.set(base, n)
    const departures = b.stopped ? [] : oneEach(b)
    const duration = /(\d{1,2})\s*N\s*(\d{1,2})\s*[ĐD](?![\p{L}])/iu.exec(b.name.normalize('NFC'))
    const note = [b.rule && !b.stopped && !departures.length ? `${b.rule} (chưa ghi ngày cụ thể)` : undefined, ...b.notes].filter(Boolean).join('; ').slice(0, 500)
    return {
      key: n > 1 ? `${base} #${n}` : base,
      name: b.name,
      ...(b.remark && { remark: b.remark.slice(0, 200) }),
      tab: LIST_TAB,
      ...(duration && { duration: `${duration[1]}N${duration[2]}Đ` }),
      ...(note && { note }),
      ...(!b.stopped && b.doubts.length && { doubts: [...new Set(b.doubts)].slice(0, 8) }),
      ...(b.stopped && { stopped: true }),
      links: b.links,
      departures,
    }
  })
  return { ok: true, programs, tabs: [LIST_TAB] }
}
