import { z } from 'zod'
import { isoTimestampSchema } from '@/shared/validation/common'
import { safeHrefSchema } from '@/modules/content/schemas/safe-href'

/**
 * Ưu đãi (promotion) = a normal Content Hub article in the `uu-dai`
 * category, plus this small "deal sticker" stored in content_articles.deal
 * (database/migrations/0023_content_deals.sql). Everything a visitor sees
 * on /uu-dai comes from these fields or from the article itself, so staff
 * change a promotion in Admin → Ưu đãi without touching code.
 */

/** Groups shown as filter chips on /uu-dai. Labels and colours live in lib/deals/deal-config.ts. */
export const DEAL_GROUP_KEYS = ['combo-le-tet', 'du-thuyen', 'doanh-nghiep-mice', 'early-bird', 'last-minute', 'nhom-zalo', 'khac'] as const
export const dealGroupSchema = z.enum(DEAL_GROUP_KEYS)
export type DealGroup = z.infer<typeof dealGroupSchema>

export const DEAL_TONES = ['red', 'orange', 'gold', 'teal', 'blue'] as const
export const dealToneSchema = z.enum(DEAL_TONES)
export type DealTone = z.infer<typeof dealToneSchema>

const line = (max: number) => z.string().trim().min(1).max(max)
const optionalLine = (max: number) => z.string().trim().max(max).optional()

export const dealSchema = z
  .object({
    group: dealGroupSchema,
    /** Big label on the card: "Giảm 15%", "Tặng 1 đêm", "Mua 4 tặng 1". */
    badge: line(40),
    tone: dealToneSchema.default('red'),
    /** Optional: the deal is shown as "Sắp mở" until then. */
    startsAt: isoTimestampSchema.optional(),
    /** Required: after this moment the card moves to "Đã kết thúc" by itself. */
    endsAt: isoTimestampSchema,
    /** Free text, e.g. "Khởi hành 01/12/2026 – 28/02/2027". */
    travelPeriod: optionalLine(120),
    /** Free text, e.g. "Từ 2.990.000đ/khách" or "Báo giá theo đoàn". Never required. */
    priceNote: optionalLine(80),
    /** Scarcity note, e.g. "Còn 12 suất". Only write what is true. */
    slotsNote: optionalLine(60),
    /** What the customer gets (quà tặng, dịch vụ kèm). */
    highlights: z.array(line(200)).max(8).default([]),
    /** Điều kiện áp dụng. */
    conditions: z.array(line(300)).max(12).default([]),
    /** Optional promo code to quote when booking. */
    code: optionalLine(30),
    ctaLabel: optionalLine(40),
    /** Defaults to the Zalo link of the page settings. */
    ctaHref: safeHrefSchema.optional(),
    /** Sample content shipped with the site: shown with a "Mẫu" ribbon until replaced. */
    isSample: z.boolean().default(false),
  })
  .strict()
  .refine((deal) => !deal.startsAt || new Date(deal.startsAt) < new Date(deal.endsAt), {
    message: 'Ngày bắt đầu phải trước hạn chót',
    path: ['endsAt'],
  })

export type Deal = z.infer<typeof dealSchema>

/** Page-level settings of /uu-dai, stored on the `uu-dai` category (content_categories.landing). */
export const dealLandingSchema = z
  .object({
    heroTitle: line(120),
    heroHighlight: optionalLine(80),
    heroSubtitle: optionalLine(400),
    /** Site paths (/images/x.jpg) or public Media Library URLs (Supabase storage), the only hosts next/image allows. */
    heroImages: z
      .array(
        z
          .string()
          .trim()
          .max(500)
          .regex(/^(\/(?!\/)[A-Za-z0-9._/-]+|https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/\S+)$/, 'Ảnh phải là đường dẫn trong website hoặc ảnh từ Media'),
      )
      .max(3)
      .default([]),
    zaloGroupUrl: safeHrefSchema.optional(),
    zaloGroupName: optionalLine(80),
    zaloGroupPitch: optionalLine(300),
    hotline: optionalLine(20),
  })
  .strict()

export type DealLanding = z.infer<typeof dealLandingSchema>
