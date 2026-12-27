import { z } from 'zod'
import { transportModeSchema } from '@/modules/group-tours/schemas/group-tour.schema'
import { PICKUP_ADJUST_TYPES, PICKUP_KINDS, PICKUP_TIME_MODES } from '@/lib/group-tour-pickups/schema'

/**
 * What Claude must return when it reads a supplier file for tour ghép.
 *
 * Close to `minhviet.group-tours.v1` (lib/group-tours/import-format.ts) but
 * NOT the same: every price and date carries the exact sentence it came
 * from (`*Quote`), prices are the numbers AS WRITTEN in the file (Minh
 * Việt's markup is added later by code, never by the model), and the model
 * reports what it is unsure about instead of guessing. Code then turns this
 * into an import file and checks it (checks.ts).
 *
 * Every key must be present, so "unknown" is `null`, never a missing key.
 * The schema is written into the prompt as JSON Schema (not enforced by the
 * API: it is too large for structured outputs, see lib/ai-import/json-reply.ts);
 * code validates Claude's answer with this zod schema.
 */

const nullableText = z.string().nullable()
const nullableMoney = z.number().int().nullable()

export const aiDepartureSchema = z.object({
  /** YYYY-MM-DD. */
  departureDate: z.string(),
  returnDate: nullableText,
  /** True when the file gives day/month without a year and the model chose the year. */
  yearAssumed: z.boolean(),
  priceAdult: nullableMoney,
  priceChild: nullableMoney,
  priceChildNote: nullableText,
  priceInfant: nullableMoney,
  priceInfantNote: nullableText,
  singleSupplement: nullableMoney,
  seatsTotal: z.number().int().nullable(),
  status: z.enum(['OPEN', 'LIMITED', 'FULL', 'CANCELLED']),
  note: nullableText,
  /** Exact text from the file that shows this date. */
  dateQuote: z.string(),
  /** Exact text from the file that shows the adult price of this date (null when there is no price). */
  priceQuote: nullableText,
})
export type AiDeparture = z.infer<typeof aiDepartureSchema>

export const aiRecurrenceSchema = z.object({
  pattern: z.enum(['DAILY', 'WEEKLY']),
  weekdays: z.array(z.number().int()),
  startDate: nullableText,
  endDate: nullableText,
  priceAdult: nullableMoney,
  priceChild: nullableMoney,
  priceChildNote: nullableText,
  priceInfant: nullableMoney,
  priceInfantNote: nullableText,
  singleSupplement: nullableMoney,
  note: nullableText,
  quote: z.string(),
  priceQuote: nullableText,
})
export type AiRecurrence = z.infer<typeof aiRecurrenceSchema>

export const aiPriceOptionSchema = z.object({
  label: z.string(),
  priceAdult: nullableMoney,
  note: nullableText,
  priceQuote: nullableText,
})

/**
 * Điểm đón (owner 27/12/2026). The model copies; a full price per point goes to
 * priceAdult and code works out the difference (lib/ai-import/group-tours/pickups.ts).
 */
export const aiPickupSchema = z.object({
  /** City / province: "Hải Phòng", "Hải Dương". */
  area: z.string(),
  place: nullableText,
  /** "Xe từ Hà Nội": only when separate buses run from different cities. */
  routeLabel: nullableText,
  kind: z.enum(PICKUP_KINDS),
  timeMode: z.enum(PICKUP_TIME_MODES),
  /** HH:MM. */
  time: nullableText,
  timeTo: nullableText,
  nightBefore: z.boolean(),
  adjustType: z.enum(PICKUP_ADJUST_TYPES),
  adjustUnit: z.enum(['PER_GUEST', 'PER_GROUP']),
  amountAdult: nullableMoney,
  amountChild: nullableMoney,
  amountInfant: nullableMoney,
  /** Full tour price when picked up here, only when the file writes one. */
  priceAdult: nullableMoney,
  priceChild: nullableMoney,
  dropoffNote: nullableText,
  note: nullableText,
  /** Exact text that names the place and the time. */
  quote: nullableText,
  /** Exact text that shows the surcharge, discount or full price. */
  priceQuote: nullableText,
})
export type AiPickup = z.infer<typeof aiPickupSchema>

/** A tour photo chosen by staff on the review page (never by the AI). */
export const aiTourImageSchema = z.object({ src: z.string().max(1000), alt: z.string().max(300) })

export const aiTourSchema = z.object({
  market: z.enum(['INTERNATIONAL', 'DOMESTIC']),
  code: nullableText,
  name: z.string(),
  route: nullableText,
  summary: z.string(),
  durationDays: z.number().int(),
  durationNights: z.number().int(),
  departureCities: z.array(z.string()),
  region: z.string(),
  countries: z.array(z.string()),
  destinations: z.array(z.string()),
  themes: z.array(z.string()),
  transportModes: z.array(transportModeSchema),
  carrier: nullableText,
  transportLegs: z.array(
    z.object({
      code: nullableText,
      from: nullableText,
      to: nullableText,
      departTime: nullableText,
      arriveTime: nullableText,
      note: nullableText,
    }),
  ),
  transportNote: nullableText,
  hotelStarsMin: z.number().int().nullable(),
  hotelStarsMax: z.number().int().nullable(),
  hotelNote: nullableText,
  groupSizeNote: nullableText,
  singleSupplementNote: nullableText,
  highlights: z.array(z.string()),
  itinerary: z.array(
    z.object({
      day: z.number().int(),
      title: z.string(),
      meals: nullableText,
      description: z.string(),
      overnight: nullableText,
      /** Điểm tham quan của ngày (owner 14/12: so sánh tour). Optional: older jobs have none. */
      sights: z.array(z.object({ name: z.string(), entry: z.enum(['TICKET', 'OUTSIDE']).nullable() })).optional(),
    }),
  ),
  includes: z.array(z.string()),
  excludes: z.array(z.string()),
  childPolicy: z.array(z.string()),
  notes: z.array(z.string()),
  cancellationPolicy: z.array(z.string()),
  departures: z.array(aiDepartureSchema),
  recurrence: aiRecurrenceSchema.nullable(),
  priceOptions: z.array(aiPriceOptionSchema),
  /**
   * RETAIL = price for end customers; PARTNER = net/agent/"giá đối tác"
   * table; UNKNOWN = the file does not say.
   */
  priceKind: z.enum(['RETAIL', 'PARTNER', 'UNKNOWN']),
  /**
   * Ảnh tour do NHÂN VIÊN chọn ở màn hình duyệt (owner 14/12/2026: file nhà
   * cung cấp không kèm ảnh). AI không điền: bị bỏ khỏi khuôn gửi AI và bị
   * xóa khỏi câu trả lời. Chỉ nhận ảnh của Thư viện ảnh khi nhập.
   */
  gallery: z.array(aiTourImageSchema).max(20).optional(),
  /**
   * Child / infant price as a percentage of the adult price when the file
   * says so ("trẻ em 2–11 tuổi: 90% giá người lớn", "dưới 2 tuổi: 20%").
   * Code turns it into a price for every date (owner 14/12/2026).
   * Optional: jobs read before this field existed have no such key.
   */
  childPercent: z.number().int().nullable().optional(),
  infantPercent: z.number().int().nullable().optional(),
  /** Exact text from the file that shows these percentages. */
  percentQuote: nullableText.optional(),
  /**
   * "Thẻ thông số" for comparing tours on the same route (owner 14/12/2026).
   * Optional: jobs read before this existed have none. null = file does not say.
   */
  spec: z
    .object({
      hotels: z.array(z.object({ name: z.string(), stars: z.number().int().nullable(), area: z.enum(['CENTER', 'SUBURB']).nullable() })),
      mainMeals: z.number().int().nullable(),
      specialtyMeals: z.array(z.string()),
      shoppingStops: z.number().int().nullable(),
      shoppingNote: nullableText,
      freeSessions: z.number().int().nullable(),
      directFlight: z.boolean().nullable(),
      tipNote: nullableText,
      /** Bước D1 (optional: jobs read earlier lack them). Mandatory shopping stops, shown publicly. */
      shoppingPlaces: z.array(z.object({ name: z.string(), day: z.number().int().nullable() })).optional(),
      /** Old jobs only (D1); new prompt asks tipMode. */
      tipIncluded: z.boolean().nullable().optional(),
      /** INCLUDED / REQUIRED / SUGGESTED / VOLUNTARY, null = file does not say. */
      tipMode: z.enum(['INCLUDED', 'REQUIRED', 'SUGGESTED', 'VOLUNTARY']).nullable().optional(),
      /** Tip per guest per day, in tipCurrency. */
      tipGuidePerDay: z.number().nullable().optional(),
      tipDriverPerDay: z.number().nullable().optional(),
      tipTotalPerDay: z.number().nullable().optional(),
      tipCurrency: z.string().nullable().optional(),
      /**
       * Quà tặng đặc biệt (owner 14/12/2026): chỉ khi file ghi "tặng". quote = câu
       * trong file nói về món quà; code kiểm tra câu đó có thật trong file.
       * Optional: jobs read before this existed have none.
       */
      gifts: z
        .array(
          z.object({
            kind: z.enum(['MEAL', 'SHOW', 'EXPERIENCE', 'OTHER']),
            title: z.string(),
            text: nullableText,
            day: z.number().int().nullable(),
            quote: nullableText,
          }),
        )
        .optional(),
    })
    .nullable()
    .optional(),
  /** Điểm đón theo thứ tự xe chạy. Optional: jobs read before 27/12/2026 have none. */
  pickups: z.array(aiPickupSchema).optional(),
  /** Supplier / operator names, logos text, phones, websites seen in the file (kept internal, never published). */
  supplierMentions: z.array(z.string()),
  /** Anything unclear, contradictory or missing, one short Vietnamese sentence each. */
  uncertainties: z.array(z.string()),
})
export type AiTour = z.infer<typeof aiTourSchema>

export const aiExtractionSchema = z.object({
  tours: z.array(aiTourSchema),
  /** Short note when the file holds no usable tour (e.g. a passport sample). */
  fileNote: nullableText,
})
export type AiExtraction = z.infer<typeof aiExtractionSchema>

/** The format written into the AI prompt: same as the draft, without staff-only fields. */
export const aiExtractionPromptSchema = z.object({
  tours: z.array(aiTourSchema.omit({ gallery: true })),
  fileNote: nullableText,
})
