import type { LinkedSheet } from '@/lib/ai-import/xlsx'
import type { DailyRates, DailyTable, ProgramChange, SheetProgram } from '@/lib/supplier-sheets/model'
import { fold, money } from '@/lib/supplier-sheets/text'

/**
 * "Bảng hằng ngày theo mã tour" (owner 31/12/2026): day tours that leave every
 * day, so the table has a tour code, a retail and an agent price, and no date
 * column. A dated table is a train timetable; this one is a menu. Pure, tested.
 */
const CODE = /^(tour code|code tour|[a-z]+ code|code$|ma (tour|chuong trinh|ct)\b)/
const NAME = /^(tour\b|chuong trinh|ten (tour|chuong trinh)|hanh trinh)/
const RETAIL = /^(public|cong bo|retail|gia (ban|cong bo|le)\b)/
const AGENT = /^(partner|thu ve|net\b|gia net\b|agent|(gia )?dai ly)/
const CHILD = /(tre em|\bchd\b|\bchild)/
const FOREIGN = /(quoc te|foreign|nuoc ngoai)/
/** "ABC02**", "CODE 13", "HCMC01". */
const CODE_VALUE = /^[a-z]+[ -]?\d+\W*$/
const HEADING_MAX = 60
const HEADER_ROWS = 30

type Column = 'code' | 'name' | 'link' | 'section' | 'remark' | 'time' | 'adult' | 'child' | 'agentAdult' | 'agentChild' | 'foreign'
type Columns = Partial<Record<Column, number>>

/** "NGƯỜI LỚN" means nothing without the "PARTNER RATE" merged above it, so two heading rows are read together. */
function columnsOf(top: string[], sub: string[]): Columns {
  const found: Columns = {}
  const put = (key: Column, at: number) => { found[key] ??= at }
  let group: 'retail' | 'agent' | undefined
  for (let i = 0; i < Math.max(top.length, sub.length); i++) {
    const above = fold(top[i] ?? '')
    const own = fold(sub[i] ?? '')
    // A heading merged across is written once: an empty cell still belongs to it.
    if (above) group = above.length > HEADING_MAX ? undefined : RETAIL.test(above) ? 'retail' : AGENT.test(above) ? 'agent' : undefined
    if (!own || own.length > HEADING_MAX) continue
    const kind = RETAIL.test(own) ? 'retail' : AGENT.test(own) ? 'agent' : group
    if (kind === 'agent' && FOREIGN.test(own)) put('foreign', i)
    else if (kind) put(kind === 'retail' ? (CHILD.test(own) ? 'child' : 'adult') : CHILD.test(own) ? 'agentChild' : 'agentAdult', i)
    else if (CODE.test(own)) put('code', i)
    else if (NAME.test(own)) put('name', i)
    else if (/^(link|itinerary|lich trinh)/.test(own)) put('link', i)
    else if (/^khu vuc/.test(own)) put('section', i)
    else if (/^(luu y|ghi chu|note)/.test(own)) put('remark', i)
    else if (/^(thoi gian|time|gio)\b/.test(own)) put('time', i)
  }
  return found
}

const hasCode = (cells: string[]) => cells.some((c) => c.length < HEADING_MAX && CODE.test(fold(c)))
/** A table of tours by code, whatever its prices look like. */
export const looksLikeTourCodes = (sheet: LinkedSheet) => sheet.rows.slice(0, HEADER_ROWS).some(hasCode)

function headerAt(rows: string[][]): { columns: Columns; first: number; next: number } | null {
  for (let r = 0; r < Math.min(rows.length, HEADER_ROWS); r++) {
    if (!hasCode(rows[r])) continue
    const two = hasCode(rows[r + 1] ?? [])
    const columns = columnsOf(rows[r], two ? rows[r + 1] : rows[r])
    if (columns.code !== undefined && columns.name !== undefined && columns.agentAdult !== undefined) return { columns, first: r, next: r + (two ? 2 : 1) }
  }
  return null
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const iso = (y: number, m: number, d: number) => {
  const date = new Date(Date.UTC(y, m - 1, d))
  return date.getUTCMonth() === m - 1 && date.getUTCDate() === d ? date.toISOString().slice(0, 10) : undefined
}

/** "Áp dụng từ 11/10/2026 đến khi có thông báo mới", "from January 1, 2026 to May 31, 2026". */
export function validity(lines: string[]): Pick<DailyTable, 'validFrom' | 'validTo'> {
  const out: Pick<DailyTable, 'validFrom' | 'validTo'> = {}
  for (const line of lines.map(fold)) {
    if (!/(ap dung|hieu luc|apply|application|effective|valid|den het)/.test(line)) continue
    for (const m of line.matchAll(/(\d{1,2})\/(\d{1,2})\/(\d{4})|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? (\d{1,2})(?:st|nd|rd|th)?,? (\d{4})/g)) {
      const date = m[1] ? iso(Number(m[3]), Number(m[2]), Number(m[1])) : iso(Number(m[6]), MONTHS.indexOf(m[4]) + 1, Number(m[5]))
      const end = /(den( het)?( ngay)?|\bto|until|till|-|–)\s*$/.test(line.slice(0, m.index))
      if (date) out[end ? 'validTo' : 'validFrom'] ??= date
    }
  }
  return out
}

const tidy = (text: string) => text.replace(/\*\*/g, '').replace(/\s+/g, ' ').trim()

function tableOf(rows: string[][], first: number, end: number): DailyTable {
  const head = rows.slice(0, first).flatMap((c) => c[0] || [])
  const tail = rows.slice(end)
  const areas: DailyTable['areas'] = []
  for (const cells of tail) {
    const fee = cells.find((c) => /^\+?\s*[\d.,]+\s*(d|vnd)\s*\/\s*khach$/.test(fold(c)))
    if (fee && cells[0] && cells[0].length <= 80 && !areas.some((a) => a.name === cells[0])) areas.push({ name: cells[0], fee: money(fee, 0)! })
  }
  const all = [...head, ...tail.map((c) => c[0] ?? '')]
  const holiday = all.map((t) => /(?:\ble\b|\btet\b|holiday)[^\d%]{0,40}(?:phu thu|surcharge)[^\d%]{0,12}(\d{1,3} ?%|\d[\d.,]{4,} ?(?:vnd|d)\b)/.exec(fold(t))?.[1]).find(Boolean)
  const child = tail.map((c) => c[0] ?? '').find((t) => /^chinh sach tre em/.test(fold(t)))
  return {
    ...validity(head),
    holiday: holiday && (holiday.includes('%') ? holiday.replace(' ', '') : `${money(holiday, 0)!.toLocaleString('vi-VN')}đ`),
    childPolicy: child && tidy(child).replace(/^[^:]*:\s*/, '').slice(0, 300),
    conditions: head.slice(1).map(tidy).join(' · ').slice(0, 500) || undefined,
    areas: areas.slice(0, 40),
    unreadTabs: [],
  }
}

/** null = not a table of this kind. Key without the number that tells rows of one name apart. */
export function readDailySheet(sheet: LinkedSheet): SheetProgram[] | null {
  const header = headerAt(sheet.rows)
  if (!header) return null
  const { columns } = header
  const used = Object.values(columns)
  const tours: Omit<SheetProgram, 'daily'>[] = []
  const rates: Omit<DailyRates, 'table'>[] = []
  // Everything below the last tour: surcharges, child policy.
  let end = header.next
  for (let r = header.next; r < sheet.rows.length; r++) {
    const cells = sheet.rows[r]
    const at = (c: Column) => (columns[c] === undefined ? '' : (cells[columns[c]] ?? '').trim())
    // Only a plain amount is a price: "Plus 100,000" or "80% Adult" is not.
    const amount = (c: Column) => (/^\d[\d.,\s]*(k|đ|vnd|vnđ)?$/i.test(at(c)) ? money(at(c), 100_000) : undefined)
    const code = at('code').replace(/\s+/g, ' ')
    const [name, ...rest] = at('name').split('\n').map((l) => l.trim()).filter(Boolean)
    const coded = CODE_VALUE.test(fold(code))
    if (!name || (amount('agentAdult') === undefined && !coded)) {
      // Blank rows and titles stand between tours; another table with its own columns ends the list.
      if (used.filter((i) => cells[i]).length >= 2) break
      continue
    }
    end = r + 1
    const remark = at('remark').replace(/\s+/g, ' ')
    const foreign = amount('foreign')
    const url = columns.link === undefined ? undefined : sheet.links[r]?.[columns.link]
    tours.push({
      key: coded ? fold(code) : fold(`${name} ${remark}`).replace(/[^a-z0-9]+/g, ' ').trim(),
      name: name.slice(0, 200),
      remark: [remark, ...rest].filter(Boolean).join(' · ').slice(0, 300) || undefined,
      section: at('section').split('\n')[0].slice(0, 160) || undefined,
      note: [at('time').replace(/\s+/g, ' '), foreign !== undefined && `Giá đại lý khách quốc tế ${foreign.toLocaleString('vi-VN')}đ`].filter(Boolean).join(' · ').slice(0, 500) || undefined,
      links: url && /^https:\/\//.test(url) ? [url] : [],
      departures: [],
    })
    rates.push({ code: coded ? code.slice(0, 40) : undefined, adult: amount('adult'), child: amount('child'), agentAdult: amount('agentAdult'), agentChild: amount('agentChild') })
  }
  if (!tours.length) return null
  const table = tableOf(sheet.rows, header.first, end)
  return tours.map((t, i) => ({ ...t, daily: { ...rates[i], table: { ...table } } }))
}

// What changed ------------------------------------------------------------------

const vnd = (v?: number) => (v === undefined ? 'chưa có' : `${v.toLocaleString('vi-VN')}đ`)
const day = (v?: string) => (v ? v.split('-').reverse().join('/') : 'không ghi')
const RATES: [keyof Omit<DailyRates, 'code' | 'table'>, string][] = [
  ['adult', 'Bán lẻ người lớn'],
  ['child', 'Bán lẻ trẻ em'],
  ['agentAdult', 'Giá đại lý người lớn'],
  ['agentChild', 'Giá đại lý trẻ em'],
]
export const rateLines = (now: DailyRates, before?: DailyRates) =>
  RATES.flatMap(([key, label]) => (before ? (before[key] === now[key] ? [] : [`${label}: ${vnd(before[key])} → ${vnd(now[key])}`]) : now[key] === undefined ? [] : [`${label}: ${vnd(now[key])}`]))

function tableLines(before: DailyTable, now: DailyTable): string[] {
  const words = (label: string, a?: string, b?: string) => (a === b ? [] : [`${label}: ${a ?? 'không ghi'} → ${b ?? 'không ghi'}`])
  const lines = [
    ...words('Áp dụng từ', day(before.validFrom), day(now.validFrom)),
    ...words('Hết hạn', day(before.validTo), day(now.validTo)),
    ...words('Phụ thu lễ, Tết', before.holiday, now.holiday),
    ...words('Chính sách trẻ em', before.childPolicy, now.childPolicy),
    ...[...new Set([...before.areas, ...now.areas].map((a) => a.name))].flatMap((name) => {
      const [a, b] = [before, now].map((t) => t.areas.find((x) => x.name === name)?.fee)
      return a === b ? [] : [`Phụ thu đón ${name}: ${vnd(a)} → ${vnd(b)}`]
    }),
  ]
  // The dates and the holiday stand in these lines too: only say it when nothing above did.
  return lines.length || before.conditions === now.conditions ? lines : [`Điều kiện: ${now.conditions ?? 'đã bỏ'}`]
}

/** One line of news per tab, not one per tour. */
export function tableChanges(before: SheetProgram[], after: SheetProgram[]): ProgramChange[] {
  const seen = new Set<string | undefined>()
  return after.flatMap((p) => {
    if (!p.daily || seen.has(p.tab)) return []
    seen.add(p.tab)
    const old = before.find((o) => o.daily && o.tab === p.tab)
    const lines = old ? tableLines(old.daily!.table, p.daily.table) : []
    return lines.length ? [{ kind: 'CHANGED' as const, key: `bang ${p.tab ?? ''}`, name: ['Điều kiện chung', p.tab].filter(Boolean).join(' · '), added: [], removed: [], prices: [], coms: [], newLinks: [], lines }] : []
  })
}
