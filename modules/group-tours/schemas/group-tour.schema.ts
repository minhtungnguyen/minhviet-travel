import { z } from 'zod'

/**
 * One contract for "tour ghép" everywhere: the code seed
 * (lib/group-tours/group-tours-seed.ts), rows read from `group_tours` /
 * `group_tour_departures` (database/migrations/0031_group_tours.sql), the
 * admin form and the bulk import (AI Import). Rows from the database are
 * parsed with these schemas before rendering, so a bad row is skipped
 * instead of breaking the page.
 */

export const groupTourMarketSchema = z.enum(['INTERNATIONAL', 'DOMESTIC'])
export type GroupTourMarket = z.infer<typeof groupTourMarketSchema>

export const groupTourStatusSchema = z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED'])
export type GroupTourStatus = z.infer<typeof groupTourStatusSchema>

export const departureStatusSchema = z.enum(['OPEN', 'LIMITED', 'FULL', 'CANCELLED'])
export type DepartureStatus = z.infer<typeof departureStatusSchema>

export const transportModeSchema = z.enum(['FLIGHT', 'TRAIN', 'BUS', 'CRUISE'])
export type TransportMode = z.infer<typeof transportModeSchema>

export const groupTourSlugSchema = z
  .string()
  .trim()
  .min(2)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug chỉ gồm chữ thường không dấu, số và dấu gạch ngang')

const isoDate = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày phải có dạng YYYY-MM-DD')
  .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), 'Ngày không tồn tại')

const textLine = z.string().trim().min(1)
const optionalText = z.string().trim().optional()
const money = z.number().int().nonnegative()

export const groupTourImageSchema = z.object({
  src: z.string().trim().min(1),
  alt: z.string().trim().min(1),
  /** Who owns the photo / where it may be used. Internal hint, shown small. */
  credit: optionalText,
})
export type GroupTourImage = z.infer<typeof groupTourImageSchema>

export const transportLegSchema = z.object({
  /** Flight / train number, e.g. "VN348". */
  code: optionalText,
  /** IATA code or city: "HAN", "Nagoya". */
  from: optionalText,
  to: optionalText,
  departTime: optionalText,
  arriveTime: optionalText,
  /** "Chiều đi", "+1 ngày", "Giờ bay có thể thay đổi"... */
  note: optionalText,
})
export type TransportLeg = z.infer<typeof transportLegSchema>

export const itineraryDaySchema = z.object({
  day: z.number().int().min(1).max(60),
  title: textLine,
  /** "Sáng, trưa, tối" / "Ăn trên máy bay". */
  meals: optionalText,
  /** Plain text, paragraphs separated by a blank line, "- " for bullets. Never HTML. */
  description: z.string().trim().default(''),
  /** "Khách sạn 4* tại Kandy". */
  overnight: optionalText,
})
export type ItineraryDay = z.infer<typeof itineraryDaySchema>

export const departureSchema = z.object({
  id: z.string().min(1).optional(),
  departureDate: isoDate,
  returnDate: isoDate.optional(),
  /** Retail VND per adult. Missing = "Liên hệ báo giá" for this date. */
  priceAdult: money.optional(),
  priceChild: money.optional(),
  /** When the price is a rule, e.g. "90% giá người lớn". */
  priceChildNote: optionalText,
  priceInfant: money.optional(),
  priceInfantNote: optionalText,
  singleSupplement: money.optional(),
  seatsTotal: z.number().int().nonnegative().optional(),
  seatsAvailable: z.number().int().nonnegative().optional(),
  status: departureStatusSchema.default('OPEN'),
  note: optionalText,
})
export type GroupTourDeparture = z.infer<typeof departureSchema>

/**
 * Repeating departures for tours that leave every day or every week
 * ("Khởi hành hàng ngày", "Thứ 6 hàng tuần"). Dates in `departures` stay
 * for special dates (Tết, holidays) and override the pattern on that day.
 */
export const recurrencePatternSchema = z.enum(['DAILY', 'WEEKLY'])
export type RecurrencePattern = z.infer<typeof recurrencePatternSchema>

export const recurrenceSchema = z.object({
  pattern: recurrencePatternSchema,
  /** WEEKLY only: 0 = Chủ nhật … 6 = Thứ 7. Empty = "hàng tuần", day agreed when booking. */
  weekdays: z.array(z.number().int().min(0).max(6)).default([]),
  /** Optional season window; empty = all year. */
  startDate: isoDate.optional(),
  endDate: isoDate.optional(),
  priceAdult: money.optional(),
  priceChild: money.optional(),
  priceChildNote: optionalText,
  priceInfant: money.optional(),
  priceInfantNote: optionalText,
  singleSupplement: money.optional(),
  /** "Không áp dụng dịp lễ, Tết", "Giá từ Hà Nội 2.750.000đ". */
  note: optionalText,
})
export type GroupTourRecurrence = z.infer<typeof recurrenceSchema>

/** One price line when the price depends on the hotel class: "Khách sạn 3 sao phố" → 1.950.000đ. */
export const priceOptionSchema = z.object({
  label: textLine,
  priceAdult: money.optional(),
  /** "Happy, Maison, Đức Lam Hà hoặc tương đương". */
  note: optionalText,
})
export type GroupTourPriceOption = z.infer<typeof priceOptionSchema>

export const groupTourSchema = z.object({
  id: z.string().min(1),
  market: groupTourMarketSchema,
  code: optionalText,
  slug: groupTourSlugSchema,
  name: textLine,
  route: optionalText,
  summary: textLine,
  durationDays: z.number().int().min(1).max(60),
  durationNights: z.number().int().min(0).max(60),
  departureCities: z.array(textLine).default([]),
  region: textLine,
  countries: z.array(textLine).default([]),
  destinations: z.array(textLine).default([]),
  themes: z.array(textLine).default([]),
  transportModes: z.array(transportModeSchema).default([]),
  carrier: optionalText,
  transportLegs: z.array(transportLegSchema).default([]),
  transportNote: optionalText,
  hotelStarsMin: z.number().int().min(1).max(5).optional(),
  hotelStarsMax: z.number().int().min(1).max(5).optional(),
  hotelNote: optionalText,
  groupSizeNote: optionalText,
  singleSupplementNote: optionalText,
  highlights: z.array(textLine).default([]),
  itinerary: z.array(itineraryDaySchema).default([]),
  includes: z.array(textLine).default([]),
  excludes: z.array(textLine).default([]),
  childPolicy: z.array(textLine).default([]),
  notes: z.array(textLine).default([]),
  cancellationPolicy: z.array(textLine).default([]),
  gallery: z.array(groupTourImageSchema).default([]),
  departures: z.array(departureSchema).default([]),
  recurrence: recurrenceSchema.optional(),
  /** Price per hotel class (land tours). Applies to every date unless the date has its own price. */
  priceOptions: z.array(priceOptionSchema).default([]),
  /** Staff only. Never rendered publicly. */
  internalNote: optionalText,
  /** Staff only: source file / import batch. */
  sourceRef: optionalText,
  isFeatured: z.boolean().default(false),
  position: z.number().int().default(0),
  status: groupTourStatusSchema,
  seoTitle: optionalText,
  seoDescription: optionalText,
  updatedAt: z.string().optional(),
})
export type GroupTour = z.infer<typeof groupTourSchema>

const checkTour = <
  T extends {
    durationDays: number
    durationNights: number
    hotelStarsMin?: number
    hotelStarsMax?: number
    departures: GroupTourDeparture[]
    recurrence?: GroupTourRecurrence
  },
>(
  tour: T,
  ctx: z.RefinementCtx,
) => {
  const rec = tour.recurrence
  if (rec?.startDate && rec.endDate && rec.endDate < rec.startDate) {
    ctx.addIssue({ code: 'custom', path: ['recurrence', 'endDate'], message: 'Ngày kết thúc lịch lặp trước ngày bắt đầu' })
  }
  // "2N3Đ" is normal for overnight-bus tours (a night on the bus each way), so one extra night is allowed.
  if (tour.durationNights > tour.durationDays + 1) {
    ctx.addIssue({ code: 'custom', path: ['durationNights'], message: 'Số đêm nhiều hơn số ngày quá 1' })
  }
  if (tour.hotelStarsMin && tour.hotelStarsMax && tour.hotelStarsMax < tour.hotelStarsMin) {
    ctx.addIssue({ code: 'custom', path: ['hotelStarsMax'], message: 'Hạng sao tối đa nhỏ hơn hạng sao tối thiểu' })
  }
  const seen = new Set<string>()
  tour.departures.forEach((departure, index) => {
    if (seen.has(departure.departureDate)) {
      ctx.addIssue({ code: 'custom', path: ['departures', index, 'departureDate'], message: `Ngày ${departure.departureDate} bị trùng` })
    }
    seen.add(departure.departureDate)
    if (departure.returnDate && departure.returnDate < departure.departureDate) {
      ctx.addIssue({ code: 'custom', path: ['departures', index, 'returnDate'], message: 'Ngày về trước ngày đi' })
    }
    if (departure.seatsAvailable !== undefined && departure.seatsTotal !== undefined && departure.seatsAvailable > departure.seatsTotal) {
      ctx.addIssue({ code: 'custom', path: ['departures', index, 'seatsAvailable'], message: 'Số chỗ còn lớn hơn tổng số chỗ' })
    }
  })
}

/** What the admin form submits (no id/timestamps; the server assigns those). */
export const groupTourInputSchema = groupTourSchema
  .omit({ id: true, updatedAt: true })
  .extend({ websiteId: z.string().uuid() })
  .superRefine(checkTour)
export type GroupTourInput = z.infer<typeof groupTourInputSchema>

export const groupTourParsedSchema = groupTourSchema.superRefine(checkTour)
