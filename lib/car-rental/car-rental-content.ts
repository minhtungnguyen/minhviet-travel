import { z } from 'zod'

/**
 * /car-rental: "Thuê xe" (brief mục 23). Every word, route, vehicle group
 * and price is edited in Admin → Nội dung trang → "Thuê xe" (CMS key
 * `car-rental`); the seed below is only what shows until something is
 * published.
 *
 * Rules from the owner, do not undo:
 * - Minh Việt Travel advises, sells and dispatches cars from partner
 *   transport companies. Never say the cars are Minh Việt's own.
 * - No partner name, logo, phone, address, photo or price-list image.
 * - Prices here are Minh Việt's selling prices only. Never store partner
 *   or net prices, commission or margin in this content: it is public.
 * - A price shows only when `priceConfirmed` is on and a price is filled
 *   in; otherwise the card says "Liên hệ báo giá".
 * - Never claim a seat or car is available. Every request is a quote
 *   request until a consultant confirms the car and the price.
 * - No made-up policies, surcharges or amenities.
 */

const text = (max = 400) => z.string().trim().min(1).max(max)
const optionalText = (max = 200) => z.string().trim().max(max)
/**
 * `credit`: author + licence of a free-licence photo (e.g. "Ảnh: Tên tác giả, CC BY-SA 4.0, Wikimedia Commons").
 * Shown small on the photo; empty for Minh Việt's own photos.
 */
const image = z.object({ src: text(500), alt: text(200), credit: optionalText(200).optional() })
const slug = z.string().regex(/^[a-z0-9-]+$/, 'Chỉ dùng chữ thường không dấu, số và dấu gạch ngang')
/** A price in VND (whole đồng). Empty = not given. */
const vnd = z.number().int().min(0).max(1_000_000_000).optional()

/** The four ways to book a car. Values are fixed (the form and filters use them); labels come from `modes`. */
export const CAR_MODES = ['ghep', 'bao', 'san-bay', 'tu-lai'] as const
export type CarMode = (typeof CAR_MODES)[number]

/** Icons an editor can pick. */
export const CAR_ICONS = [
  'users',
  'car',
  'bus',
  'plane',
  'key',
  'briefcase',
  'party',
  'building',
  'route',
  'calendar',
  'shield',
  'headset',
] as const

export const carRentalContentSchema = z.object({
  seo: z.object({ title: text(120), description: text(300) }),

  /** Phone and Zalo for this page only (owner 06/12/2026). Other pages keep the company hotline from Admin → Cài đặt. */
  contact: z.object({
    hotline: text(30),
    zaloHref: text(300),
  }),

  hero: z.object({
    eyebrow: text(60),
    title: text(120),
    accent: z.string().trim().max(120),
    description: text(600),
    /** Short facts under the headline. Only confirmed facts. */
    chips: z.array(text(60)).max(4),
    /** Optional background photo (a car Minh Việt may use). Empty = graphic only. */
    images: z.array(image).max(1),
    searchTitle: text(80),
    searchButton: text(40),
    quoteButton: text(40),
    /** Under the search box: makes clear nothing is booked yet. */
    searchNote: text(300),
  }),

  /** Yellow note above prices. */
  notice: z.object({ show: z.boolean(), text: text(400) }),

  modes: z.object({
    eyebrow: text(60),
    title: text(160),
    description: optionalText(400),
    items: z
      .array(
        z.object({
          mode: z.enum(CAR_MODES),
          icon: z.enum(CAR_ICONS),
          title: text(60),
          tagline: text(120),
          description: text(400),
          /** How the price is counted, e.g. "Giá theo ghế". */
          priceBasis: text(80),
          points: z.array(text(120)).max(5),
          ctaLabel: text(40),
        }),
      )
      .min(1)
      .max(4),
  }),

  routeBoard: z.object({
    eyebrow: text(60),
    title: text(160),
    description: optionalText(400),
    /** e.g. which provinces are connected. Empty = hidden. */
    areaNote: optionalText(300),
    /** Shown on a route without a confirmed price. */
    noPriceLabel: text(60),
    /** Small line under every price. */
    priceNote: text(200),
    routes: z
      .array(
        z.object({
          id: slug,
          mode: z.enum(['ghep', 'bao']),
          from: text(60),
          to: text(60),
          /** On = runs both ways (⇄). */
          bothWays: z.boolean(),
          /** Which cars, e.g. "Xe 5 – 16 chỗ". */
          vehicles: optionalText(80),
          priceMin: vnd,
          /** Empty = a single price. */
          priceMax: vnd,
          /** Xe ghép only: price for 2 seats booked together. */
          twoSeatMin: vnd,
          twoSeatMax: vnd,
          /** Off = the card shows "Liên hệ báo giá" even if prices are filled in. */
          priceConfirmed: z.boolean(),
          /** Run times, if confirmed. Empty = hidden. */
          schedule: optionalText(120),
          note: optionalText(200),
          /** Off = hidden from the website. */
          show: z.boolean(),
        }),
      )
      .max(80),
  }),

  vehicles: z.object({
    eyebrow: text(60),
    title: text(160),
    description: optionalText(400),
    items: z
      .array(
        z.object({
          id: slug,
          seats: z.number().int().min(1).max(60),
          title: text(60),
          /** Example models, e.g. "Mitsubishi Xpander, VinFast Limo Green". Empty = hidden. */
          examples: optionalText(160),
          /** Only if confirmed. Empty = hidden. */
          luggage: optionalText(120),
          /** Only confirmed amenities. */
          amenities: z.array(text(60)).max(6),
          /** What it is used for / which routes. */
          serves: text(200),
          /** "Có giá tham khảo theo tuyến" or "Liên hệ báo giá". */
          priceBasis: text(80),
          /** Which booking modes this group fits; the card's button preselects the first. */
          modes: z.array(z.enum(CAR_MODES)).min(1).max(4),
          /** Photo of this kind of car. Empty = drawn icon. */
          images: z.array(image).max(1),
        }),
      )
      .min(1)
      .max(12),
  }),

  airport: z.object({
    eyebrow: text(60),
    title: text(160),
    description: optionalText(400),
    items: z
      .array(
        z.object({
          id: slug,
          from: text(60),
          to: text(60),
          vehicle: text(80),
          examples: optionalText(160),
          note: optionalText(200),
          price: vnd,
          /** e.g. "1 chiều". */
          unit: text(30),
          priceConfirmed: z.boolean(),
        }),
      )
      .max(12),
  }),

  selfDrive: z.object({
    /** Off = the whole block is hidden. */
    show: z.boolean(),
    eyebrow: text(60),
    title: text(160),
    description: optionalText(400),
    vehicleName: text(60),
    area: text(120),
    images: z.array(image).max(2),
    dailyRates: z.array(z.object({ label: text(60), price: vnd, unit: text(30) })).max(6),
    longRates: z.array(z.object({ label: text(60), price: vnd })).max(6),
    /** Range, free km, extra km. Shown as they are. */
    specs: z.array(z.object({ label: text(80), value: text(80) })).max(6),
    /** Delivery fees: shown as typed (not marked up). */
    delivery: z.array(z.object({ label: text(120), value: text(80) })).max(4),
    terms: optionalText(300),
    ctaLabel: text(40),
  }),

  business: z.object({
    eyebrow: text(60),
    title: text(160),
    description: optionalText(400),
    items: z.array(z.object({ icon: z.enum(CAR_ICONS), title: text(80), description: text(300) })).min(1).max(6),
    ctaLabel: text(40),
  }),

  process: z.object({
    eyebrow: text(60),
    title: text(160),
    steps: z.array(z.object({ title: text(80), description: text(300) })).min(1).max(6),
  }),

  /** Price/cancellation/waiting/toll rules. Turn an item on only once agreed with the partners. */
  policies: z.object({
    eyebrow: text(60),
    title: text(160),
    description: optionalText(400),
    items: z.array(z.object({ title: text(80), text: text(600), show: z.boolean() })).max(8),
  }),

  faq: z.object({
    eyebrow: text(60),
    title: text(160),
    items: z.array(z.object({ question: text(200), answer: text(800) })).max(10),
  }),

  quote: z.object({
    eyebrow: text(60),
    title: text(160),
    description: text(400),
    submitLabel: text(40),
    /** Under the button and on the thank-you card. */
    nextSteps: text(300),
  }),
})

export type CarRentalContent = z.infer<typeof carRentalContentSchema>

export const carRentalSectionLabels: Record<keyof CarRentalContent, string> = {
  seo: 'SEO',
  contact: 'Hotline & Zalo riêng của mảng xe',
  hero: 'Đầu trang & ô tìm xe',
  notice: 'Ghi chú về giá (vàng)',
  modes: 'Các hình thức dịch vụ',
  routeBoard: 'Tuyến & giá (xe ghép, bao xe)',
  vehicles: 'Nhóm xe',
  airport: 'Đưa đón sân bay',
  selfDrive: 'Thuê xe tự lái',
  business: 'Nhu cầu doanh nghiệp',
  process: 'Quy trình',
  policies: 'Chính sách (chỉ bật khi đã thống nhất với đối tác)',
  faq: 'Hỏi đáp',
  quote: 'Biểu mẫu nhận báo giá',
}
