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

/** Stored as text[] without a database check, so a new vehicle needs no migration: add it here, in TRANSPORT_LABELS and TRANSPORT_ICONS. */
export const TRANSPORT_MODES = ['FLIGHT', 'TRAIN', 'HIGH_SPEED_TRAIN', 'BUS', 'SLEEPER_BUS', 'CRUISE', 'FAST_FERRY', 'SPEEDBOAT'] as const
export const transportModeSchema = z.enum(TRANSPORT_MODES)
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
  /**
   * Điểm tham quan của ngày, for "so sánh tour cùng hành trình" (owner
   * 14/12/2026). entry: TICKET = có vé vào cửa, OUTSIDE = chỉ ngắm bên ngoài.
   */
  sights: z
    .array(z.object({ name: textLine, entry: z.enum(['TICKET', 'OUTSIDE']).optional() }))
    .max(30)
    .optional(),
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

/**
 * Ưu đãi nhóm (owner 14/12/2026), hai kiểu:
 *   PER_GUEST  từ minGuests khách trở lên, MỖI KHÁCH được giảm amount;
 *   PER_GROUP  đoàn / booking từ minGuests khách, CẢ ĐOÀN được giảm amount.
 * Shown on the website; changed per tour in Admin.
 */
export const groupDiscountModeSchema = z.enum(['PER_GUEST', 'PER_GROUP'])
export type GroupDiscountMode = z.infer<typeof groupDiscountModeSchema>
export const groupDiscountSchema = z.object({
  mode: groupDiscountModeSchema,
  minGuests: z.number().int().min(2).max(200),
  amount: z.number().int().positive().max(100_000_000),
  /** "Không áp dụng dịp Tết". */
  note: optionalText,
})
export type GroupDiscount = z.infer<typeof groupDiscountSchema>

/**
 * Quà tặng đặc biệt (owner 14/12/2026): bữa ăn, tiết mục nghệ thuật, trải
 * nghiệm... mà tour tặng thêm cho đoàn. Lưu trong `spec` (jsonb sẵn có của
 * migration 0052), không cần migration. Chỉ ghi khi chương trình có nói,
 * không bịa. Tên loại quà hiện trên web lấy từ CMS (trang tour ghép, mục "gifts").
 */
export const giftKindSchema = z.enum(['MEAL', 'SHOW', 'EXPERIENCE', 'OTHER'])
export type GiftKind = z.infer<typeof giftKindSchema>
export const GIFT_KINDS = giftKindSchema.options
export const tourGiftSchema = z.object({
  kind: giftKindSchema,
  /** "Bữa tối buffet hải sản", "Show Tống Thành Thiên Cổ Tình". */
  title: z.string().trim().min(1).max(120),
  /** Một hai câu mô tả, không bắt buộc. */
  text: z.string().trim().max(400).optional(),
  /** Ngày thứ mấy trong lịch trình nhận quà, nếu chương trình ghi. */
  day: z.number().int().min(1).max(60).optional(),
})
export type TourGift = z.infer<typeof tourGiftSchema>

/**
 * "Thẻ thông số" of a tour (migration 0052 `spec`), so tours on the same
 * route can be compared line by line (bước D) and the AI CSKH can explain
 * a choice from facts. Every field is optional: empty = the file does not say.
 */
export const tourSpecSchema = z.object({
  /** Khách sạn từng đêm / từng nơi: "Khách sạn Holiday Inn 4* trung tâm Thâm Quyến". */
  hotels: z.array(z.object({ name: textLine, stars: z.number().int().min(1).max(5).optional(), area: z.enum(['CENTER', 'SUBURB']).optional() })).max(15).optional(),
  /** Số bữa chính (trưa + tối) có trong giá; trống = web tự đếm từ bữa ăn từng ngày (lib/group-tours/meals.ts). */
  mainMeals: z.number().int().min(0).max(60).optional(),
  /** Quà tặng đặc biệt, hiện trên thẻ tour, trang chi tiết và file chương trình. */
  gifts: z.array(tourGiftSchema).max(10).optional(),
  /** Bữa đặc sản: "Lẩu Tứ Xuyên", "Vịt quay Bắc Kinh". */
  specialtyMeals: z.array(textLine).max(15).optional(),
  /** Số điểm mua sắm bắt buộc (0 = không ghé). */
  shoppingStops: z.number().int().min(0).max(20).optional(),
  shoppingNote: optionalText,
  /** Số buổi tự do. */
  freeSessions: z.number().int().min(0).max(30).optional(),
  directFlight: z.boolean().optional(),
  /** "Tip 200.000đ/khách/ngày cho HDV và lái xe". */
  tipNote: optionalText,
  /** Cũ (D1): true = tip đã gồm trong giá tour, false = khách tự trả. Thay bằng tipMode, vẫn đọc được. */
  tipIncluded: z.boolean().optional(),
  /**
   * Cách tính tip (owner 14/12/2026): INCLUDED đã gồm trong giá; REQUIRED khách trả
   * theo mức chương trình ghi (tour quốc tế); SUGGESTED mức gợi ý, khách tùy;
   * VOLUNTARY tự nguyện, không bắt buộc (mặc định tour trong nước).
   */
  tipMode: z.enum(['INCLUDED', 'REQUIRED', 'SUGGESTED', 'VOLUNTARY']).optional(),
  /** Mức tip mỗi khách mỗi ngày, theo đơn vị tipCurrency (mặc định VND). */
  tipGuidePerDay: z.number().min(0).max(10_000_000).optional(),
  tipDriverPerDay: z.number().min(0).max(10_000_000).optional(),
  /** Khi chương trình chỉ ghi chung "HDV và lái xe". */
  tipTotalPerDay: z.number().min(0).max(10_000_000).optional(),
  tipCurrency: z.enum(['VND', 'USD', 'CNY', 'THB', 'KRW', 'JPY', 'SGD', 'HKD', 'TWD', 'EUR', 'AUD', 'MYR']).optional(),
  /** Điểm mua sắm bắt buộc, hiện công khai (owner 14/12/2026): "Cửa hàng lụa", ngày ghé. */
  shoppingPlaces: z.array(z.object({ name: textLine, day: z.number().int().min(1).max(60).optional() })).max(20).optional(),
  /**
   * Nhãn "Minh Việt khuyên chọn" (bước D1): có lý do = tour được khuyên chọn
   * trong nhóm cùng hành trình. Một nhóm chỉ một tour (GroupTourService).
   */
  recommendedReason: z.string().trim().min(1).max(160).optional(),
  /** Staff only: tour id đã bấm "Bỏ qua" gợi ý gom nhóm, để không gợi ý lại. Bị lược khỏi trang công khai. */
  compareSkip: z.array(z.string().min(1)).max(100).optional(),
})
export type TourSpec = z.infer<typeof tourSpecSchema>
export type TipMode = NonNullable<TourSpec['tipMode']>
export type TipCurrency = NonNullable<TourSpec['tipCurrency']>
export const TIP_CURRENCIES = tourSpecSchema.shape.tipCurrency.unwrap().options

/** Khóa nhóm "cùng hành trình": chữ thường không dấu, gạch ngang (vd da-nang-hoi-an-4n3d). */
export const compareGroupSchema = groupTourSlugSchema

/**
 * Bước C (migration 0053): file khách tải về (form khai báo visa, tờ khai…).
 * Only files from the public Media Library bucket; PDF / Word, ≤ 10 MB.
 */
export const DOWNLOAD_FORM_MAX_BYTES = 10 * 1024 * 1024
export const DOWNLOAD_FORM_MIME = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
] as const
export const WORD_MIME = [
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
] as const
/** https URL of the public Media Library bucket only (migration 0053 checks the same). */
export const MEDIA_PUBLIC_URL = /^https:\/\/[A-Za-z0-9.-]+\/storage\/v1\/object\/public\/media-public\/[^?#]+$/
/**
 * FORM = tờ khai khách điền (vd tờ khai thông tin visa đoàn): BẮT BUỘC Word (owner 14/12/2026).
 * GUIDE = tài liệu hướng dẫn để đọc: PDF hoặc Word.
 */
export const downloadFormKindSchema = z.enum(['FORM', 'GUIDE'])
export const downloadFormSchema = z
  .object({
    kind: downloadFormKindSchema,
    label: textLine,
    url: z.string().regex(MEDIA_PUBLIC_URL, 'File phải lấy từ Thư viện (công khai)'),
    fileName: textLine,
    mime: z.enum(DOWNLOAD_FORM_MIME, { message: 'Chỉ nhận file PDF hoặc Word' }),
    sizeBytes: z.number().int().min(1).max(DOWNLOAD_FORM_MAX_BYTES, 'File tối đa 10 MB'),
  })
  .refine((f) => f.kind !== 'FORM' || (WORD_MIME as readonly string[]).includes(f.mime), {
    message: 'Tờ khai cho khách điền phải là file Word (.doc, .docx), không dùng PDF',
    path: ['mime'],
  })
export type DownloadForm = z.infer<typeof downloadFormSchema>
export const passportSampleSchema = z.object({ src: z.string().regex(MEDIA_PUBLIC_URL, 'Ảnh phải lấy từ Thư viện (công khai)'), alt: textLine })

/** Em bé: dưới 2 tuổi; trẻ em: từ 2 đến dưới 12 tuổi (column defaults, migration 0052). */
export const DEFAULT_INFANT_AGE_UNDER = 2
export const DEFAULT_CHILD_AGE_UNDER = 12

/**
 * Mã tour nội bộ: MV_<KÝ HIỆU NCC>_<MÃ NƯỚC>_<SỐ>, vd MV_DSV_TQ_001 (migrations 0052, 0061). Staff only.
 * MV_ is optional here only so codes issued before 0061 can still be read; the service and the DB always write it.
 */
export const internalTourCodeSchema = z
  .string()
  .trim()
  .regex(/^(MV_)?[A-Z0-9]{2,10}_[A-Z]{2,3}_[0-9]{3,4}$/, 'Mã nội bộ có dạng MV_KÝHIỆU_NƯỚC_SỐ, vd MV_DSV_TQ_001')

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
  /**
   * Giá trẻ em / em bé theo % giá người lớn (owner 14/12/2026). A date with
   * its own child/infant price keeps it; otherwise the price is adult × %,
   * rounded UP to 1.000đ (lib/group-tours/pricing.ts). Ages are counted on
   * the departure date: em bé dưới infantAgeUnder tuổi, trẻ em từ
   * infantAgeUnder đến dưới childAgeUnder tuổi.
   */
  childPercent: z.number().int().min(1).max(100).optional(),
  infantPercent: z.number().int().min(0).max(100).optional(),
  infantAgeUnder: z.number().int().min(1).max(6).optional(),
  childAgeUnder: z.number().int().min(2).max(18).optional(),
  groupDiscounts: z.array(groupDiscountSchema).max(10).optional(),
  /** Migration 0052, public: nhóm "cùng hành trình" và thẻ thông số (so sánh, bước D). */
  compareGroup: compareGroupSchema.optional(),
  spec: tourSpecSchema.optional(),
  /** Staff only (migration 0052): nhà cung cấp và mã tour nội bộ. Never rendered publicly. */
  supplierId: z.string().uuid().optional(),
  internalCode: internalTourCodeSchema.optional(),
  /** Bước C (migration 0053), public: thủ tục visa / giấy thông hành dạng chữ, ảnh mẫu hộ chiếu, file tải về. */
  visaInfo: z.string().trim().max(8000).optional(),
  passportSample: passportSampleSchema.optional(),
  downloadForms: z.array(downloadFormSchema).max(10).optional(),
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
    infantAgeUnder?: number
    childAgeUnder?: number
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
  if ((tour.childAgeUnder ?? DEFAULT_CHILD_AGE_UNDER) <= (tour.infantAgeUnder ?? DEFAULT_INFANT_AGE_UNDER)) {
    ctx.addIssue({ code: 'custom', path: ['childAgeUnder'], message: 'Tuổi trẻ em phải lớn hơn tuổi em bé' })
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
