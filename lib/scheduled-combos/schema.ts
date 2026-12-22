import { z } from 'zod'
import { groupTourImageSchema, groupTourSlugSchema } from '@/modules/group-tours/schemas/group-tour.schema'

/**
 * "Combo du lịch" có lịch và giá (migration 0057, owner duyệt 22/12/2026).
 * One combo = one departure city; one departure = one date pair AND one
 * flight pair, because the same day has several flights at different prices.
 * Not the quote-based combos of the CMS page `combo` (lib/showroom).
 */

export const COMBO_COMPONENTS = ['FLIGHT', 'HOTEL', 'TICKET', 'TRANSFER', 'MEAL', 'TOUR', 'CRUISE'] as const
export type ComboComponent = (typeof COMBO_COMPONENTS)[number]
export const AVAILABILITIES = ['OPEN', 'LIMITED', 'FULL', 'ASK'] as const
export type Availability = (typeof AVAILABILITIES)[number]

const line = z.string().trim().min(1).max(500)
const lines = z.array(line).max(40)
const optional = (max: number) => z.string().trim().min(1).max(max).optional()
const key = z.string().regex(/^[a-z0-9]{1,20}$/, 'Mã chỉ gồm chữ thường không dấu và số, tối đa 20 ký tự')
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày chưa đúng')
const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Giờ có dạng 08:55')

export const priceClassSchema = z.object({
  key,
  label: z.string().trim().min(1).max(80),
  detail: optional(300),
  /** Words that identify this class in the header of the supplier's file: "4*", "villa". */
  match: z.array(z.string().trim().min(1).max(40)).max(6).default([]),
})
export type PriceClass = z.infer<typeof priceClassSchema>

export const ageBandSchema = z.object({
  key,
  label: z.string().trim().min(1).max(80),
  minAge: z.number().int().min(0).max(120),
  maxAge: z.number().int().min(0).max(120),
})
export type AgeBand = z.infer<typeof ageBandSchema>

/** { h3: { adult: 4690000 } }. A missing amount = "Liên hệ", never 0. */
export const pricesSchema = z.record(z.string(), z.record(z.string(), z.number().int().min(1000).max(1_000_000_000)))
export type Prices = z.infer<typeof pricesSchema>

export const departureRowSchema = z
  .object({
    departureDate: isoDate,
    returnDate: isoDate,
    outboundCode: z.string().trim().max(12).default(''),
    outboundTime: clock.optional(),
    returnCode: z.string().trim().max(12).default(''),
    returnTime: clock.optional(),
    prices: pricesSchema.default({}),
    /** Staff only. */
    seats: z.number().int().min(0).max(10_000).optional(),
  })
  .refine((r) => r.returnDate >= r.departureDate, { message: 'Ngày về trước ngày đi', path: ['returnDate'] })
export type DepartureRow = z.infer<typeof departureRowSchema>

export type ComboDeparture = DepartureRow & { id: string; availability: Availability; isOpen: boolean }

export const comboStatusSchema = z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED'])
export type ComboStatus = z.infer<typeof comboStatusSchema>

export const comboFieldsSchema = z.object({
  slug: groupTourSlugSchema,
  name: z.string().trim().min(2, 'Nhập tên combo').max(200),
  summary: z.string().trim().max(600).default(''),
  departureCity: optional(80),
  destination: z.string().trim().min(2, 'Nhập điểm đến').max(80),
  components: z.array(z.enum(COMBO_COMPONENTS)).min(1, 'Chọn ít nhất một thành phần'),
  carrier: optional(80),
  priceClasses: z.array(priceClassSchema).min(1, 'Cần ít nhất một hạng giá').max(10),
  ageBands: z.array(ageBandSchema).min(1, 'Cần ít nhất một nhóm tuổi').max(8),
  highlights: lines.default([]),
  includes: lines.default([]),
  excludes: lines.default([]),
  notes: lines.default([]),
  cancellationPolicy: lines.default([]),
  gallery: z.array(groupTourImageSchema).max(20).default([]),
  lowSeatThreshold: z.number().int().min(0).max(200).default(10),
  bookingCutoffDays: z.number().int().min(0).max(60).default(2),
  seatsFreshHours: z.number().int().min(1).max(720).default(24),
  isFeatured: z.boolean().default(false),
  position: z.number().int().default(0),
  seoTitle: optional(200),
  seoDescription: optional(400),
  status: comboStatusSchema.default('DRAFT'),
})

/** Staff-only fields: never selected by the public client (no anon grant). */
const staffFields = { supplierId: z.string().uuid().optional(), sourceMatch: optional(120), internalNote: optional(4000) }

export const comboInputSchema = comboFieldsSchema.extend(staffFields).superRefine((c, ctx) => {
  const dup = (values: string[]) => values.find((v, i) => values.indexOf(v) !== i)
  const dupClass = dup(c.priceClasses.map((x) => x.key))
  if (dupClass) ctx.addIssue({ code: 'custom', path: ['priceClasses'], message: `Mã hạng "${dupClass}" bị trùng` })
  const dupBand = dup(c.ageBands.map((x) => x.key))
  if (dupBand) ctx.addIssue({ code: 'custom', path: ['ageBands'], message: `Mã nhóm tuổi "${dupBand}" bị trùng` })
  const sorted = [...c.ageBands].sort((a, b) => a.minAge - b.minAge)
  sorted.forEach((b, i) => {
    if (b.maxAge < b.minAge || (i > 0 && sorted[i - 1].maxAge >= b.minAge)) {
      ctx.addIssue({ code: 'custom', path: ['ageBands'], message: `Nhóm tuổi "${b.label}" chưa hợp lý hoặc chồng lên nhóm khác` })
    }
  })
  if (c.status === 'PUBLISHED' && c.gallery.length === 0) ctx.addIssue({ code: 'custom', path: ['gallery'], message: 'Cần ít nhất một ảnh trước khi đăng' })
})
export type ComboInput = z.infer<typeof comboInputSchema>

export type Combo = z.infer<typeof comboFieldsSchema> & {
  id: string
  seatsCheckedAt?: string
  departures: ComboDeparture[]
}
export type StaffCombo = Combo & { supplierId?: string; sourceMatch?: string; internalNote?: string }

/* ------------------------------ Imports ------------------------------ */

export const CHANGE_KINDS = ['NEW', 'PRICE', 'SEATS', 'TIME', 'REOPEN', 'MISSING'] as const
export type ChangeKind = (typeof CHANGE_KINDS)[number]

export const importChangeSchema = z.object({
  key: z.string(),
  kinds: z.array(z.enum(CHANGE_KINDS)).min(1),
  row: departureRowSchema,
  before: departureRowSchema.optional(),
  /** Reasons to look twice. A change with warnings is NOT ticked by default. */
  warnings: z.array(z.string()).default([]),
})
export type ImportChange = z.infer<typeof importChangeSchema>

export const importSummarySchema = z.object({
  sheets: z.array(z.object({ name: z.string(), rows: z.number() })).default([]),
  rowsRead: z.number().default(0),
  pastRows: z.number().default(0),
  unchanged: z.number().default(0),
  skipped: z.array(z.object({ where: z.string(), reason: z.string() })).default([]),
  /** Something about the whole file looks wrong: nothing is ticked by default. */
  alerts: z.array(z.string()).default([]),
})
export type ImportSummary = z.infer<typeof importSummarySchema>

export type ComboImport = {
  id: string
  comboId: string
  sourceName: string
  /** Written by the Google Sheet sync, not by an uploaded file. */
  fromSheet: boolean
  status: 'PENDING' | 'APPLIED' | 'DISCARDED'
  createdAt: string
  appliedAt?: string
  appliedCount?: number
  summary: ImportSummary
  changes: ImportChange[]
}
