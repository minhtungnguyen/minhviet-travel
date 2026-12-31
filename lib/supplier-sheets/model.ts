import { z } from 'zod'

/**
 * Bảng tổng hợp của nhà cung cấp (migration 0071): what one reading of a
 * supplier's Google Sheet looks like. Prices in the sheet are RETAIL; the
 * cost is retail minus Com (owner 27/12/2026). Client-safe, no I/O.
 */
export const REMIND_DAYS_DEFAULT = 45
/** Second, last call. */
export const REMIND_DAYS_LAST = 15

export const seatStatusSchema = z.enum(['OPEN', 'LIMITED', 'PAUSED', 'FULL'])
export type SeatStatus = z.infer<typeof seatStatusSchema>
/** Admin wording; the website only knows Nhận khách, Sắp đầy, Hết chỗ. */
export const SEAT_STATUS_LABELS: Record<SeatStatus, string> = { OPEN: 'Còn nhận', LIMITED: 'Sắp đầy', PAUSED: 'Tạm hết', FULL: 'Hết chỗ' }
/** No status = only the size of the group is known. `left` only when the supplier really counts. */
export const sheetSeatsSchema = z.object({ status: seatStatusSchema.optional(), total: z.number().optional(), left: z.number().optional(), text: z.string() })
export type SheetSeats = z.infer<typeof sheetSeatsSchema>

/** One departure date. No price = the supplier has not priced it yet. */
export const sheetDepartureSchema = z.object({ date: z.string(), price: z.number().optional(), com: z.number().optional(), comNote: z.string().optional(), seats: sheetSeatsSchema.optional(),
  /** Danh sách chữ: the supplier's own line this date was read from. */
  line: z.string().optional(),
  /** Why this date must be looked at first. Such a date is never offered for approval. */
  check: z.string().optional(),
  /** "Mùng 1 Tết", "Giỗ tổ": shown with the date on the website. */
  dayNote: z.string().optional(),
})
export type SheetDeparture = z.infer<typeof sheetDepartureSchema>

/** What one tab says for all its daily tours. */
export const dailyTableSchema = z.object({
  validFrom: z.string().optional(),
  /** Missing = "đến khi có thông báo mới". */
  validTo: z.string().optional(),
  /** "20%", "100.000đ". */
  holiday: z.string().optional(),
  childPolicy: z.string().optional(),
  /** Lines above the table, in the supplier's own words. */
  conditions: z.string().optional(),
  /** Pickup surcharge per guest. */
  areas: z.array(z.object({ name: z.string(), fee: z.number() })),
  /** Tabs with tour codes but no agent price column (private tours by group size): not read, said so in Admin. */
  unreadTabs: z.array(z.string()),
})
export type DailyTable = z.infer<typeof dailyTableSchema>

/** A tour that runs every day: one price instead of a list of dates. The agent price is our cost (owner 31/12/2026). */
export const dailyRatesSchema = z.object({
  code: z.string().optional(),
  adult: z.number().optional(),
  child: z.number().optional(),
  agentAdult: z.number().optional(),
  agentChild: z.number().optional(),
  table: dailyTableSchema,
})
export type DailyRates = z.infer<typeof dailyRatesSchema>

export const sheetProgramSchema = z.object({
  key: z.string(),
  name: z.string(),
  /** Lines under the route: "2 BỮA LẨU", "NO SHOP". */
  remark: z.string().optional(),
  /** Tab it stands in, when the file has several. */
  tab: z.string().optional(),
  section: z.string().optional(),
  duration: z.string().optional(),
  transport: z.string().optional(),
  note: z.string().optional(),
  /** What the system could not take as written, for a person to look at. Not the supplier's words. */
  doubts: z.array(z.string()).optional(),
  /** Word programmes. */
  /** Moved to "Sản phẩm dừng bán": no dates any more. */
  stopped: z.boolean().optional(),
  links: z.array(z.string()),
  /** The sheet writes "Tháng 12" without a year: the year given to the first date, kept for the next reading. */
  firstDay: z.string().optional(),
  departures: z.array(sheetDepartureSchema),
  daily: dailyRatesSchema.optional(),
})
export type SheetProgram = z.infer<typeof sheetProgramSchema>
export const sheetProgramsSchema = z.array(sheetProgramSchema)

const pricedSchema = z.object({ dates: z.array(z.string()), from: z.number().optional(), to: z.number().optional() })
export type ValueChange = z.infer<typeof pricedSchema>

export const programChangeSchema = z.object({
  kind: z.enum(['NEW', 'GONE', 'CHANGED']),
  key: z.string(),
  name: z.string(),
  duration: z.string().optional(),
  added: z.array(sheetDepartureSchema),
  removed: z.array(z.string()),
  prices: z.array(pricedSchema),
  coms: z.array(pricedSchema),
  /** Word files not seen before (all of them for a NEW programme). */
  newLinks: z.array(z.string()),
  note: z.string().optional(),
  transport: z.string().optional(),
  /** Daily tours: what changed, already in words. */
  lines: z.array(z.string()).optional(),
})
export type ProgramChange = z.infer<typeof programChangeSchema>
export const programChangesSchema = z.array(programChangeSchema)

export const costOf = (d: Pick<SheetDeparture, 'price' | 'com'>) => (d.price !== undefined && d.com !== undefined ? d.price - d.com : undefined)
export const upcoming = (p: Pick<SheetProgram, 'departures'>, today: string) => p.departures.filter((d) => d.date >= today)
/** Still offered: has a date ahead, or runs every day. */
export const running = (p: Pick<SheetProgram, 'departures' | 'daily'>, today: string) => Boolean(p.daily) || upcoming(p, today).length > 0
export const lastDate = (p: Pick<SheetProgram, 'departures'>) => p.departures.at(-1)?.date
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000)
/** SHEET: Google Sheet or Excel. DOC: a list typed into a Google Doc (migrations/0084). */
export type SourceType = 'SHEET' | 'DOC'
/** Google Sheet, Google Doc: its id. SharePoint: the share link without its query. */
export const sheetUrl = (sheetId: string, source: SourceType = 'SHEET') => (sheetId.startsWith('https://') ? sheetId : `https://docs.google.com/${source === 'DOC' ? 'document' : 'spreadsheets'}/d/${sheetId}/edit`)
export const docIdFrom = (link: string) => /docs\.google\.com\/document\/(?:u\/\d+\/)?d\/([A-Za-z0-9_-]{20,100})/.exec(link)?.[1]

export const priceSheetInputSchema = z.object({
  categoryKey: z.string().min(1, 'Chọn mảng dịch vụ'),
  label: z.string().trim().max(120).optional().transform((v) => v || undefined),
  link: z.string().trim().min(1, 'Dán link bảng tổng hợp'),
  /** Tabs the staff do not want followed (old copies). A new tab is followed by itself. */
  skippedTabs: z.array(z.string().max(100)).max(100).default([]),
  enabled: z.boolean(),
  remindDays: z.coerce.number().int().min(REMIND_DAYS_LAST + 1, `Nhắc trước từ ${REMIND_DAYS_LAST + 1} ngày`).max(180, 'Nhắc trước tối đa 180 ngày'),
})

export type PriceSheet = {
  id: string
  websiteId: string
  supplierId: string
  categoryKey: string
  label?: string
  sheetId: string
  sourceType: SourceType
  /** Tabs with a price table seen by the last reading. */
  tabs: string[]
  skippedTabs: string[]
  enabled: boolean
  remindDays: number
  programs?: SheetProgram[]
  checkedAt?: string
  changedAt?: string
  createdAt?: string
  error?: string
  alertedAt?: string
}
export type SheetChangeRow = { id: string; priceSheetId: string; foundAt: string; changes: ProgramChange[]; notifiedAt?: string }
