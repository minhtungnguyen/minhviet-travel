import { z } from 'zod'

/**
 * Điểm đón tour ghép (owner 27/12/2026; migration 0062). A tour can pick
 * guests up at several places on its route, each with its own time and a
 * surcharge or a discount. Anything the supplier has not confirmed stays
 * empty and the website says "Liên hệ Minh Việt Travel".
 */

export const PICKUP_KINDS = ['AIRPORT', 'HOTEL', 'STATION', 'BORDER', 'FIXED', 'ROUTE', 'CUSTOM'] as const
export const pickupKindSchema = z.enum(PICKUP_KINDS)
export type PickupKind = z.infer<typeof pickupKindSchema>
export const PICKUP_KIND_LABELS: Record<PickupKind, string> = {
  AIRPORT: 'Đón tại sân bay',
  HOTEL: 'Đón tại khách sạn',
  STATION: 'Đón tại bến xe, nhà ga, bến tàu',
  BORDER: 'Đón tại cửa khẩu',
  FIXED: 'Điểm đón cố định',
  ROUTE: 'Đón dọc tuyến',
  CUSTOM: 'Đón theo địa chỉ khách yêu cầu',
}

/** EXACT đúng giờ; APPROX giờ dự kiến, du di theo giờ xe chạy; TICKET theo giờ bay / tàu của khách; CONTACT chưa rõ. */
export const PICKUP_TIME_MODES = ['EXACT', 'APPROX', 'TICKET', 'CONTACT'] as const
export type PickupTimeMode = (typeof PICKUP_TIME_MODES)[number]
export const PICKUP_TIME_LABELS: Record<PickupTimeMode, string> = {
  EXACT: 'Giờ chính xác',
  APPROX: 'Giờ dự kiến (du di)',
  TICKET: 'Theo giờ bay, giờ tàu',
  CONTACT: 'Chưa rõ',
}

export const PICKUP_ADJUST_TYPES = ['NONE', 'SURCHARGE', 'DISCOUNT', 'CONTACT'] as const
export type PickupAdjustType = (typeof PICKUP_ADJUST_TYPES)[number]
export const PICKUP_ADJUST_LABELS: Record<PickupAdjustType, string> = {
  NONE: 'Bằng giá tour',
  SURCHARGE: 'Phụ thu',
  DISCOUNT: 'Giảm',
  CONTACT: 'Chưa rõ',
}

export const CONTACT_TEXT = 'Liên hệ Minh Việt Travel'

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Tối đa ${max} ký tự`)
    .optional()
    .transform((v) => v || undefined)
/** Staff type "5h30", "5h" or "5:30"; stored as "05:30". */
const time = z.preprocess((v) => {
  const m = typeof v === 'string' ? /^\s*(\d{1,2})\s*[h:.]\s*(\d{2})?\s*$/i.exec(v) : null
  return m ? `${m[1].padStart(2, '0')}:${m[2] ?? '00'}` : v
}, z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Giờ đón có dạng 05:30 hoặc 22:00'))
const amount = (min: number) => z.number().int().min(min).max(100_000_000, 'Số tiền quá lớn')

export const pickupInputSchema = z
  .object({
    id: z.string().uuid().optional(),
    /** "Xe từ Hải Phòng": only when the tour runs separate buses with their own price. */
    routeLabel: text(80),
    areaId: z.string().uuid('Chọn khu vực đón'),
    placeId: z.string().uuid().optional(),
    kind: pickupKindSchema,
    timeMode: z.enum(PICKUP_TIME_MODES),
    time: time.optional(),
    timeTo: time.optional(),
    /** -1 = đêm trước ngày 1. */
    dayOffset: z.union([z.literal(-1), z.literal(0)]).default(0),
    adjustType: z.enum(PICKUP_ADJUST_TYPES),
    adjustUnit: z.enum(['PER_GUEST', 'PER_GROUP']).default('PER_GUEST'),
    amountAdult: amount(1).optional(),
    /** Empty = same as adult. */
    amountChild: amount(0).optional(),
    /** Empty = 0: em bé không cộng, không giảm. */
    amountInfant: amount(0).optional(),
    /** Empty = trả về đúng điểm đã đón. */
    dropoffNote: text(300),
    note: text(300),
  })
  .superRefine((p, ctx) => {
    const timed = p.timeMode === 'EXACT' || p.timeMode === 'APPROX'
    if (timed && !p.time) ctx.addIssue({ code: 'custom', path: ['time'], message: 'Nhập giờ đón, hoặc chọn "Chưa rõ"' })
    const priced = p.adjustType === 'SURCHARGE' || p.adjustType === 'DISCOUNT'
    if (priced && p.amountAdult === undefined) {
      ctx.addIssue({ code: 'custom', path: ['amountAdult'], message: 'Nhập số tiền phụ thu hoặc giảm, hoặc chọn "Chưa rõ"' })
    }
    if (p.routeLabel && p.routeLabel.length < 2) ctx.addIssue({ code: 'custom', path: ['routeLabel'], message: 'Tên đầu khởi hành quá ngắn' })
  })
  .transform((p) => {
    // Values left over from a previous choice never reach the database.
    const timed = p.timeMode === 'EXACT' || p.timeMode === 'APPROX'
    const priced = p.adjustType === 'SURCHARGE' || p.adjustType === 'DISCOUNT'
    const perGuest = priced && p.adjustUnit === 'PER_GUEST'
    return {
      ...p,
      time: timed ? p.time : undefined,
      timeTo: timed ? p.timeTo : undefined,
      adjustUnit: priced ? p.adjustUnit : ('PER_GUEST' as const),
      amountAdult: priced ? p.amountAdult : undefined,
      amountChild: perGuest ? p.amountChild : undefined,
      amountInfant: perGuest ? p.amountInfant : undefined,
    }
  })
export type PickupInput = z.infer<typeof pickupInputSchema>

export const pickupListSchema = z.array(pickupInputSchema).max(30, 'Mỗi tour tối đa 30 điểm đón')

export const pickupAreaInputSchema = z.object({
  name: z.string().trim().min(2, 'Tên khu vực quá ngắn').max(80),
  position: z.number().int().min(0).max(100_000).default(100),
  isActive: z.boolean().default(true),
})
export type PickupAreaInput = z.infer<typeof pickupAreaInputSchema>

export const pickupPlaceInputSchema = z.object({
  areaId: z.string().uuid('Chọn khu vực'),
  kind: pickupKindSchema,
  name: z.string().trim().min(2, 'Tên địa điểm quá ngắn').max(160),
  address: text(300),
  mapUrl: text(500).refine((v) => !v || /^https:\/\//.test(v), 'Link bản đồ phải bắt đầu bằng https://'),
  isDefault: z.boolean().default(false),
  isActive: z.boolean().default(true),
})
export type PickupPlaceInput = z.infer<typeof pickupPlaceInputSchema>

/** Chênh lệch giá vốn theo điểm đón: âm = nhà cung cấp giảm, dương = thu thêm. Staff only (group_tour.cost.*). */
export const pickupCostInputSchema = z.object({
  pickupId: z.string().uuid(),
  deltaAdult: z.number().int().min(-100_000_000).max(100_000_000).optional(),
  deltaChild: z.number().int().min(-100_000_000).max(100_000_000).optional(),
  note: text(500),
})
export type PickupCost = z.infer<typeof pickupCostInputSchema>

export type PickupArea = { id: string; name: string; slug: string; position: number; isActive: boolean }
export type PickupPlace = {
  id: string
  areaId: string
  kind: PickupKind
  name: string
  address?: string
  mapUrl?: string
  isDefault: boolean
  isActive: boolean
}
export type TourPickup = PickupInput & { id: string; tourId: string }

type Gap = { placeId?: string; kind: PickupKind; timeMode: PickupTimeMode; adjustType: PickupAdjustType }

/** What the website cannot tell a guest yet. Hotel and "theo địa chỉ khách" pickups need no place. */
export function pickupGaps(p: Gap): string[] {
  const gaps: string[] = []
  if (!p.placeId && p.kind !== 'HOTEL' && p.kind !== 'CUSTOM') gaps.push('chỗ đón')
  if (p.timeMode === 'CONTACT') gaps.push('giờ đón')
  if (p.adjustType === 'CONTACT') gaps.push('phụ thu hoặc giảm')
  return gaps
}

export type PickupSummary = { total: number; incomplete: number }
export const summarizePickups = (list: Gap[]): PickupSummary => ({
  total: list.length,
  incomplete: list.filter((p) => pickupGaps(p).length > 0).length,
})
/** "Tour còn thiếu điểm đón": no pickup point at all, or at least one with a blank. */
export const needsPickupWork = (s: PickupSummary | undefined) => !s || s.total === 0 || s.incomplete > 0

const vnd = (n: number) => `${n.toLocaleString('vi-VN')}đ`

export function pickupTimeText(p: { timeMode: PickupTimeMode; time?: string; timeTo?: string; dayOffset: number }) {
  if (p.timeMode === 'CONTACT') return CONTACT_TEXT
  if (p.timeMode === 'TICKET') return 'Theo giờ bay, giờ tàu của khách'
  const clock = `${p.time}${p.timeTo ? ` – ${p.timeTo}` : ''}${p.dayOffset === -1 ? ' đêm trước' : ''}`
  return p.timeMode === 'APPROX' ? `Dự kiến ${clock}` : clock
}

export function pickupPriceText(p: {
  adjustType: PickupAdjustType
  adjustUnit: 'PER_GUEST' | 'PER_GROUP'
  amountAdult?: number
}) {
  if (p.adjustType === 'CONTACT') return CONTACT_TEXT
  if (p.adjustType === 'NONE') return 'Giá tour'
  const verb = p.adjustType === 'SURCHARGE' ? 'Phụ thu' : 'Giảm'
  return `${verb} ${vnd(p.amountAdult ?? 0)}/${p.adjustUnit === 'PER_GROUP' ? 'nhóm' : 'khách'}`
}
