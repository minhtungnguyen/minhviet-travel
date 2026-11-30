import { z } from 'zod'
import {
  departureSchema,
  groupTourMarketSchema,
  groupTourSchema,
  type GroupTourDeparture,
} from '@/modules/group-tours/schemas/group-tour.schema'

/**
 * Bulk import format for tour ghép ("AI Import").
 *
 * Two inputs, both validated here before anything touches the database:
 *
 * 1. JSON (whole tours):
 *      { "format": "minhviet.group-tours.v1", "tours": [ { ...tour, "departures": [ ... ] } ] }
 *    Field names are the camelCase names of `groupTourSchema`. `market`
 *    ("INTERNATIONAL" | "DOMESTIC") decides which page and homepage section
 *    the tour lands in. A tour is matched to an existing one by `code`, else
 *    by `market` + `slug`. New tours are always created as drafts.
 *
 * 2. CSV (departure dates only, one row per date), to refresh schedules:
 *      tour,departure_date,price_adult,price_child,price_child_note,price_infant,price_infant_note,single_supplement,seats_total,seats_available,status,note
 *    `tour` is the tour code or slug.
 *
 * Dates may be "YYYY-MM-DD" or "DD/MM/YYYY"; money may be 14990000,
 * "14.990.000" or "14.990.000đ" (always VND). Full spec with an example:
 * docs/tour-ghep/dinh-dang-nhap-du-lieu.md.
 */

export const GROUP_TOUR_IMPORT_FORMAT = 'minhviet.group-tours.v1'

/** "18/03/2027" → "2027-03-18"; ISO stays as is. */
export function normalizeDate(value: unknown): unknown {
  if (typeof value !== 'string') return value
  const trimmed = value.trim()
  const dmy = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(trimmed)
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`
  return trimmed
}

/** 14990000 | "14.990.000" | "14,990,000 VNĐ" → 14990000. Empty → undefined. */
export function normalizeMoney(value: unknown): unknown {
  if (value === null || value === undefined) return undefined
  if (typeof value === 'number') return value
  if (typeof value !== 'string') return value
  const trimmed = value.trim()
  if (!trimmed) return undefined
  // A percentage ("90%") is not an amount: the caller keeps it as a note.
  if (trimmed.includes('%')) return value
  const digits = trimmed.replace(/[^\d]/g, '')
  return digits ? Number(digits) : value
}

const emptyToUndefined = (value: unknown) => (value === '' || value === null ? undefined : value)

/** Accepts a percentage in a price field by moving it to the matching note. */
function liftPercentages(raw: Record<string, unknown>) {
  const out: Record<string, unknown> = { ...raw }
  for (const [price, note] of [
    ['priceChild', 'priceChildNote'],
    ['priceInfant', 'priceInfantNote'],
  ] as const) {
    const value = out[price]
    if (typeof value === 'string' && value.includes('%')) {
      out[note] = out[note] ?? `${value.trim()} giá người lớn`
      delete out[price]
    }
  }
  return out
}

export const importDepartureSchema = z.preprocess((input) => {
  if (!input || typeof input !== 'object') return input
  const raw = liftPercentages(input as Record<string, unknown>)
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(raw)) out[key] = emptyToUndefined(value)
  for (const key of ['departureDate', 'returnDate']) out[key] = normalizeDate(out[key])
  for (const key of ['priceAdult', 'priceChild', 'priceInfant', 'singleSupplement']) out[key] = normalizeMoney(out[key])
  for (const key of ['seatsTotal', 'seatsAvailable']) {
    if (typeof out[key] === 'string') out[key] = Number(String(out[key]).trim())
  }
  if (typeof out.status === 'string') out.status = String(out.status).trim().toUpperCase()
  return out
}, departureSchema.omit({ id: true }))

export const importTourSchema = groupTourSchema
  .omit({ id: true, status: true, updatedAt: true, departures: true, slug: true, position: true, isFeatured: true })
  .extend({
    market: groupTourMarketSchema,
    slug: groupTourSchema.shape.slug.optional(),
    position: z.number().int().optional(),
    isFeatured: z.boolean().optional(),
    departures: z.array(importDepartureSchema).default([]),
  })
export type ImportTour = z.infer<typeof importTourSchema>

export const importFileSchema = z.object({
  format: z.literal(GROUP_TOUR_IMPORT_FORMAT),
  tours: z.array(importTourSchema).min(1, 'File không có tour nào').max(200, 'Tối đa 200 tour mỗi lần nhập'),
})
export type ImportFile = z.infer<typeof importFileSchema>

export type ImportIssue = { where: string; message: string }

function describeIssues(error: z.ZodError, prefix = ''): ImportIssue[] {
  return error.issues.slice(0, 30).map((issue) => ({
    where: [prefix, ...issue.path.map(String)].filter(Boolean).join(' › ') || '(gốc)',
    message: issue.message,
  }))
}

/** Parses pasted JSON text. Never throws: returns either the file or readable issues. */
export function parseImportJson(text: string): { ok: true; file: ImportFile } | { ok: false; issues: ImportIssue[] } {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch (error) {
    return { ok: false, issues: [{ where: 'JSON', message: error instanceof Error ? error.message : 'Không đọc được JSON' }] }
  }
  // Allow a bare array of tours for convenience.
  if (Array.isArray(data)) data = { format: GROUP_TOUR_IMPORT_FORMAT, tours: data }
  const parsed = importFileSchema.safeParse(data)
  if (!parsed.success) return { ok: false, issues: describeIssues(parsed.error) }
  return { ok: true, file: parsed.data }
}

// CSV ------------------------------------------------------------------------

export const DEPARTURE_CSV_COLUMNS = [
  'tour',
  'departure_date',
  'price_adult',
  'price_child',
  'price_child_note',
  'price_infant',
  'price_infant_note',
  'single_supplement',
  'seats_total',
  'seats_available',
  'status',
  'note',
] as const

const CSV_TO_FIELD: Record<string, string> = {
  departure_date: 'departureDate',
  return_date: 'returnDate',
  price_adult: 'priceAdult',
  price_child: 'priceChild',
  price_child_note: 'priceChildNote',
  price_infant: 'priceInfant',
  price_infant_note: 'priceInfantNote',
  single_supplement: 'singleSupplement',
  seats_total: 'seatsTotal',
  seats_available: 'seatsAvailable',
  status: 'status',
  note: 'note',
}

/** Minimal RFC 4180 reader: commas or semicolons, quotes, "" escapes, CRLF. */
export function readCsv(text: string): string[][] {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? ''
  const delimiter = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ','
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        cell += '"'
        i++
      } else if (char === '"') {
        quoted = false
      } else {
        cell += char
      }
    } else if (char === '"') {
      quoted = true
    } else if (char === delimiter) {
      row.push(cell)
      cell = ''
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i++
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else {
      cell += char
    }
  }
  if (cell !== '' || row.length) {
    row.push(cell)
    rows.push(row)
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''))
}

export type CsvDepartureRow = { tour: string; departure: Omit<GroupTourDeparture, 'id'> }

export function parseDepartureCsv(text: string): { ok: true; rows: CsvDepartureRow[] } | { ok: false; issues: ImportIssue[] } {
  const table = readCsv(text)
  if (table.length < 2) return { ok: false, issues: [{ where: 'CSV', message: 'Cần dòng tiêu đề và ít nhất 1 dòng dữ liệu' }] }
  const header = table[0].map((h) => h.trim().toLowerCase())
  if (!header.includes('tour') || !header.includes('departure_date')) {
    return { ok: false, issues: [{ where: 'Dòng 1', message: 'Thiếu cột "tour" hoặc "departure_date"' }] }
  }
  const issues: ImportIssue[] = []
  const rows: CsvDepartureRow[] = []
  table.slice(1).forEach((cells, index) => {
    const record: Record<string, string> = {}
    header.forEach((column, i) => {
      const field = CSV_TO_FIELD[column]
      if (field && cells[i] !== undefined && cells[i].trim() !== '') record[field] = cells[i].trim()
    })
    const tour = cells[header.indexOf('tour')]?.trim()
    const parsed = importDepartureSchema.safeParse(record)
    if (!tour) issues.push({ where: `Dòng ${index + 2}`, message: 'Thiếu mã hoặc slug tour' })
    else if (!parsed.success) issues.push(...describeIssues(parsed.error, `Dòng ${index + 2}`))
    else rows.push({ tour, departure: parsed.data })
  })
  return issues.length ? { ok: false, issues } : { ok: true, rows }
}

/**
 * Merge incoming dates into existing ones, keyed by departure date:
 * a date already there is updated, a new date is added, dates not in the
 * import are kept (the import never deletes a schedule).
 */
export function mergeDepartures(existing: GroupTourDeparture[], incoming: Omit<GroupTourDeparture, 'id'>[]): GroupTourDeparture[] {
  const byDate = new Map(existing.map((d) => [d.departureDate, d]))
  for (const departure of incoming) {
    const current = byDate.get(departure.departureDate)
    byDate.set(departure.departureDate, current ? { ...departure, id: current.id } : departure)
  }
  return [...byDate.values()].sort((a, b) => a.departureDate.localeCompare(b.departureDate))
}

/** Current tours as an import file: edit it (or let AI fill it) and import it back. */
export function toImportFile(tours: import('@/modules/group-tours/schemas/group-tour.schema').GroupTour[]) {
  return {
    format: GROUP_TOUR_IMPORT_FORMAT,
    tours: tours.map((tour) => {
      const copy: Partial<typeof tour> = { ...tour }
      delete copy.id
      delete copy.status
      delete copy.updatedAt
      return {
        ...copy,
        departures: tour.departures.map((d) => {
          const departure: Partial<typeof d> = { ...d }
          delete departure.id
          return departure
        }),
      }
    }),
  }
}
