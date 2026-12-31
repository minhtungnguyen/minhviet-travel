import JSZip from 'jszip'

/**
 * Excel (.xlsx) price tables from suppliers → plain text, one line per row,
 * cells joined by " | " (the same shape as Word tables, so the model's quotes
 * can be checked by code the same way).
 *
 *  - Every sheet is read, in workbook order, under "=== SHEET: <name> ===".
 *  - Merged cells: a block merged DOWN (one price for several date rows) is
 *    repeated on every row it covers, so each row reads on its own
 *    ("20/02/2027 | 11.990.000"). A block merged ACROSS is written once.
 *  - Dates stored as Excel serial numbers are written dd/mm/yyyy, clock times hh:mm; money with
 *    Vietnamese thousand dots; percentages as "90%". Formulas use the value
 *    Excel saved with the file.
 *  - Hidden sheets are skipped (often internal: net price, commission).
 *
 * Small, dependency-light reader (jszip + regex over the sheet XML). Pure
 * apart from unzipping; unit-tested with hand-built workbooks. Like copying a
 * price board onto a notepad line by line, writing the shared price next to
 * every date it covers.
 */

export const XLSX_MAX_ROWS_PER_SHEET = 2000
export const XLSX_MAX_COLS = 60
export const XLSX_MAX_SHEETS = 20
/** Suppliers keep years of hidden tabs in one file: only the visible ones count here. */
const SHOWN_SHEETS_MAX = 60

const decode = (s: string) =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&')

/** Text of a <si> / <is> element: all <t> runs (rich text included), phonetic runs skipped. */
function runText(xml: string) {
  const clean = xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '')
  return [...clean.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => decode(m[1])).join('')
}

const attr = (tag: string, name: string) => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1]

/** "B12" → { row: 11, col: 1 } (0-based). */
export function cellRef(ref: string): { row: number; col: number } | null {
  const m = /^([A-Z]+)(\d+)$/.exec(ref.toUpperCase())
  if (!m) return null
  let col = 0
  for (const ch of m[1]) col = col * 26 + (ch.charCodeAt(0) - 64)
  return { row: Number(m[2]) - 1, col: col - 1 }
}

const BUILTIN_DATE_FORMATS = new Set([14, 15, 16, 17, 22, 27, 30, 36, 50, 57])
/** h:mm, h:mm:ss, mm:ss... without a day: a clock time, not a date. */
const BUILTIN_TIME_FORMATS = new Set([18, 19, 20, 21, 45, 46, 47])
const BUILTIN_PERCENT_FORMATS = new Set([9, 10])

type CellStyle = 'date' | 'time' | 'percent' | 'number'

/** Style index → how to show the number (from styles.xml cellXfs + numFmts). */
export function readStyles(xml: string | null): CellStyle[] {
  if (!xml) return []
  const custom = new Map<number, string>()
  for (const m of xml.matchAll(/<numFmt\b[^>]*>/g)) {
    const id = Number(attr(m[0], 'numFmtId'))
    const code = decode(attr(m[0], 'formatCode') ?? '')
    custom.set(id, code)
  }
  const xfs = xml.match(/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/)?.[1] ?? ''
  return [...xfs.matchAll(/<xf\b[^>]*\/?>/g)].map((m) => {
    const id = Number(attr(m[0], 'numFmtId') ?? 0)
    if (BUILTIN_DATE_FORMATS.has(id)) return 'date'
    if (BUILTIN_TIME_FORMATS.has(id)) return 'time'
    if (BUILTIN_PERCENT_FORMATS.has(id)) return 'percent'
    const code = custom.get(id)
    if (code) {
      // Drop quoted text, escapes and colours before looking for date letters.
      const bare = code.replace(/"[^"]*"/g, '').replace(/\\./g, '').replace(/\[[^\]]*\]/g, '')
      if (bare.includes('%')) return 'percent'
      if (/h/i.test(bare) && !/[dy]/i.test(bare)) return 'time'
      if (/[dmy]/i.test(bare) && !/[#0]/.test(bare)) return 'date'
    }
    return 'number'
  })
}

/** Excel serial (1900 system, with its 1900-02-29 bug) → dd/mm/yyyy. */
export function serialToDate(serial: number, date1904 = false): string {
  const days = Math.floor(serial) + (date1904 ? 1462 : 0)
  const ms = Date.UTC(1899, 11, 30) + days * 86_400_000
  const d = new Date(ms)
  const dd = String(d.getUTCDate()).padStart(2, '0')
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0')
  return `${dd}/${mm}/${d.getUTCFullYear()}`
}

/** Fraction of a day → "07:15" (flight times in supplier schedules). */
export function serialToTime(serial: number): string {
  const minutes = Math.round((serial - Math.floor(serial)) * 1440) % 1440
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}

export function formatNumber(value: number, style: CellStyle, date1904 = false): string {
  if (!Number.isFinite(value)) return ''
  if (style === 'time') return value >= 0 ? serialToTime(value) : ''
  if (style === 'date' && value > 0 && value < 2_958_466) return serialToDate(value, date1904)
  if (style === 'percent') return `${Number((value * 100).toFixed(2))}%`
  if (Number.isInteger(value) && Math.abs(value) >= 1000) return value.toLocaleString('vi-VN').replace(/ /g, '.').replace(/,/g, '.')
  return String(Number(value.toFixed(6))).replace('.', ',')
}

/** Style index → its custom format code, for `cellAsShown`. */
export function readFormatCodes(xml: string | null): string[] {
  if (!xml) return []
  const custom = new Map([...xml.matchAll(/<numFmt\b[^>]*>/g)].map((m) => [attr(m[0], 'numFmtId') ?? '', decode(attr(m[0], 'formatCode') ?? '')]))
  const xfs = xml.match(/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/)?.[1] ?? ''
  return [...xfs.matchAll(/<xf\b[^>]*\/?>/g)].map((m) => custom.get(attr(m[0], 'numFmtId') ?? '') ?? '')
}

/**
 * A date cell the way the sheet shows it. Google Sheets turns the typed day
 * list "11, 25" into the date 25/11 with the format "m, d"; only the format
 * still says what the person typed. null = not a simple day/month format.
 */
export function cellAsShown(serial: number, code: string, date1904 = false): string | null {
  const bare = code.replace(/;@$/, '').replace(/\[[^\]]*\]/g, '').replace(/"([^"]*)"/g, '$1').replace(/\\/g, '')
  if (!/^(?:yyyy|yy|mm?|dd?|[\s,./-])+$/i.test(bare) || !/[dmy]/i.test(bare)) return null
  const [dd, mm, yyyy] = serialToDate(serial, date1904).split('/')
  const parts: Record<string, string> = { yyyy, yy: yyyy.slice(2), mm, m: String(Number(mm)), dd, d: String(Number(dd)) }
  return bare.replace(/yyyy|yy|mm?|dd?/gi, (t) => parts[t.toLowerCase()])
}

type Merge = { r1: number; c1: number; r2: number; c2: number }

export type SheetData = { name: string; rows: string[][] }
/** `links[r][c]` is the address behind `rows[r][c]`. */
export type LinkedSheet = SheetData & { links: (string | undefined)[][]; /** Columns a person does not see. Their cells are still in `rows`. */ hiddenColumns?: number[] }

/** "As a person sees it": day lists as typed, line breaks kept, hidden rows left out, links read. */
type AsShown = { codes: string[]; links: Map<string, string> }
/** Suppliers also hide old rows by squeezing them to a hairline (points). */
const HIDDEN_ROW_HEIGHT = 4

/** One worksheet XML → rows of cell text, merged blocks resolved (see top comment). */
export function readSheet(xml: string, shared: string[], styles: CellStyle[], date1904 = false): string[][] {
  return readGrid(xml, shared, styles, date1904).rows
}

function readGrid(xml: string, shared: string[], styles: CellStyle[], date1904: boolean, shown?: AsShown): { rows: string[][]; links: (string | undefined)[][]; hiddenColumns: number[] } {
  const grid: string[][] = []
  const urls: (string | undefined)[][] = []
  const hidden = new Set<number>()
  for (const row of xml.matchAll(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const body = row[1] ?? ''
    const rowTag = row[0].slice(0, row[0].indexOf('>') + 1)
    let nextCol = 0
    const rowNumber = Number(attr(rowTag, 'r') ?? grid.length + 1) - 1
    if (rowNumber >= XLSX_MAX_ROWS_PER_SHEET) break
    if (/^(1|true)$/.test(attr(rowTag, 'hidden') ?? '') || Number(attr(rowTag, 'ht') ?? 99) < HIDDEN_ROW_HEIGHT) hidden.add(rowNumber)
    for (const cell of body.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const head = `<c ${cell[1]}>`
      const inner = cell[2] ?? ''
      const pos = cellRef(attr(head, 'r') ?? '') ?? { row: rowNumber, col: nextCol }
      nextCol = pos.col + 1
      if (pos.col >= XLSX_MAX_COLS) continue
      const type = attr(head, 't')
      const raw = inner.match(/<v>([\s\S]*?)<\/v>/)?.[1]
      let text = ''
      if (type === 's') text = shared[Number(raw)] ?? ''
      else if (type === 'inlineStr') text = runText(inner.match(/<is>([\s\S]*?)<\/is>/)?.[1] ?? '')
      else if (type === 'str' || type === 'e') text = decode(raw ?? '')
      else if (type === 'b') text = raw === '1' ? 'TRUE' : 'FALSE'
      else if (raw !== undefined && raw !== '') {
        const style = Number(attr(head, 's') ?? 0)
        const kind = styles[style] ?? 'number'
        text = (shown && kind === 'date' ? cellAsShown(Number(raw), shown.codes[style] ?? '', date1904) : null) ?? formatNumber(Number(raw), kind, date1904)
      }
      text = shown ? text.replace(/[^\S\n]+/g, ' ').replace(/ ?\n[\n ]*/g, '\n').trim() : text.replace(/\s+/g, ' ').trim()
      const url = shown && (shown.links.get(attr(head, 'r') ?? '') ?? decode(inner).match(/HYPERLINK\(\s*"([^"]+)"/i)?.[1])
      if (url) (urls[pos.row] ??= [])[pos.col] = url
      if (!text) continue
      ;(grid[pos.row] ??= [])[pos.col] = text
    }
  }

  const merges: Merge[] = []
  for (const m of xml.matchAll(/<mergeCell\b[^>]*ref="([A-Z]+\d+):([A-Z]+\d+)"/g)) {
    const a = cellRef(m[1])
    const b = cellRef(m[2])
    if (a && b) merges.push({ r1: Math.min(a.row, b.row), c1: Math.min(a.col, b.col), r2: Math.min(Math.max(a.row, b.row), XLSX_MAX_ROWS_PER_SHEET - 1), c2: Math.min(Math.max(a.col, b.col), XLSX_MAX_COLS - 1) })
  }
  for (const m of merges) {
    const url = urls[m.r1]?.[m.c1]
    if (url) for (let r = m.r1 + 1; r <= m.r2; r++) (urls[r] ??= [])[m.c1] = url
    const value = grid[m.r1]?.[m.c1]
    if (!value) continue
    // Down: repeat on every row it covers (first column of the block only). Across: once.
    for (let r = m.r1 + 1; r <= m.r2; r++) (grid[r] ??= [])[m.c1] = value
  }

  const rows: string[][] = []
  const links: (string | undefined)[][] = []
  for (let r = 0; r < grid.length; r++) {
    if (shown && hidden.has(r)) continue
    const cells = Array.from({ length: grid[r]?.length ?? 0 }, (_, c) => grid[r]?.[c] ?? '')
    if (!cells.some(Boolean)) continue
    rows.push(cells)
    links.push(urls[r] ?? [])
  }
  const hiddenColumns = [...xml.matchAll(/<col\b[^>]*>/g)].flatMap((m) => {
    if (!/^(1|true)$/.test(attr(m[0], 'hidden') ?? '')) return []
    const from = Number(attr(m[0], 'min')) - 1
    return Array.from({ length: Math.max(0, Math.min(Number(attr(m[0], 'max')), XLSX_MAX_COLS) - from) }, (_, i) => from + i)
  })
  return { rows, links, hiddenColumns }
}

/** Cell reference → web address, from the sheet's <hyperlinks> and its .rels file. */
function readLinks(xml: string, rels: string): Map<string, string> {
  const targets = new Map([...rels.matchAll(/<Relationship\b[^>]*>/g)].map((m) => [attr(m[0], 'Id') ?? '', decode(attr(m[0], 'Target') ?? '')]))
  return new Map([...xml.matchAll(/<hyperlink\b[^>]*>/g)].flatMap((m) => {
    const ref = attr(m[0], 'ref')?.split(':')[0]
    const url = targets.get(attr(m[0], 'r:id') ?? '')
    return ref && url ? [[ref, url] as const] : []
  }))
}

/** Rows → text lines "a | b | c" (empty cells skipped, empty rows dropped). */
export function rowsToText(rows: string[][]): string {
  return rows
    .map((cells) => {
      return cells.map((c) => c.trim()).filter(Boolean).join(' | ')
    })
    .filter(Boolean)
    .join('\n')
}

/** Whole workbook → sheets with their rows (hidden sheets skipped). Throws on a file that is not .xlsx. */
export async function readWorkbook(buffer: Buffer | Uint8Array): Promise<SheetData[]> {
  return (await readSheets(buffer, false)).map(({ name, rows }) => ({ name, rows }))
}

/** The same sheets the way a person sees them on screen (see AsShown). */
export const readWorkbookAsShown = (buffer: Buffer | Uint8Array): Promise<LinkedSheet[]> => readSheets(buffer, true)

async function readSheets(buffer: Buffer | Uint8Array, asShown: boolean): Promise<LinkedSheet[]> {
  let zip: JSZip
  try {
    zip = await JSZip.loadAsync(buffer)
  } catch {
    throw new Error('File không phải Excel .xlsx (file .xls cũ: mở bằng Excel rồi lưu lại thành .xlsx).')
  }
  const read = async (path: string) => (await zip.file(path)?.async('string')) ?? null
  const workbook = await read('xl/workbook.xml')
  if (!workbook) throw new Error('File Excel thiếu phần workbook (có thể bị hỏng hoặc đặt mật khẩu).')
  const rels = (await read('xl/_rels/workbook.xml.rels')) ?? ''
  const targets = new Map([...rels.matchAll(/<Relationship\b[^>]*>/g)].map((m) => [attr(m[0], 'Id') ?? '', attr(m[0], 'Target') ?? '']))
  const sharedXml = (await read('xl/sharedStrings.xml')) ?? ''
  const shared = [...sharedXml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map((m) => runText(m[1]))
  const stylesXml = await read('xl/styles.xml')
  const styles = readStyles(stylesXml)
  const codes = asShown ? readFormatCodes(stylesXml) : []
  const date1904 = /<workbookPr\b[^>]*date1904="(1|true)"/.test(workbook)

  const sheets: LinkedSheet[] = []
  const listed = [...workbook.matchAll(/<sheet\b[^>]*\/?>/g)]
  for (const m of asShown ? listed : listed.slice(0, XLSX_MAX_SHEETS)) {
    if (sheets.length >= SHOWN_SHEETS_MAX) break
    const state = attr(m[0], 'state')
    if (state === 'hidden' || state === 'veryHidden') continue
    const target = targets.get(attr(m[0], 'r:id') ?? '') ?? ''
    if (!target) continue
    const path = target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^\.\//, '')}`
    const xml = await read(path)
    if (!xml) continue
    const shown = asShown ? { codes, links: readLinks(xml, (await read(path.replace(/([^/]+)$/, '_rels/$1.rels'))) ?? '') } : undefined
    sheets.push({ name: decode(attr(m[0], 'name') ?? 'Sheet'), ...readGrid(xml, shared, styles, date1904, shown) })
  }
  return sheets
}

/** Workbook → the text Claude reads and quotes are checked against. */
export async function xlsxToText(buffer: Buffer | Uint8Array): Promise<string> {
  const sheets = await readWorkbook(buffer)
  return sheets
    .map((s) => ({ name: s.name, text: rowsToText(s.rows) }))
    .filter((s) => s.text)
    .map((s) => `=== SHEET: ${s.name} ===\n${s.text}`)
    .join('\n\n')
}
