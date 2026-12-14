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
export const DEAL_GROUP_KEYS = ['combo-le-tet', 'du-thuyen', 've-vui-choi', 'doanh-nghiep-mice', 'early-bird', 'last-minute', 'nhom-zalo', 'khac'] as const
export const dealGroupSchema = z.enum(DEAL_GROUP_KEYS)
export type DealGroup = z.infer<typeof dealGroupSchema>

export const DEAL_TONES = ['red', 'orange', 'gold', 'teal', 'blue'] as const
export const dealToneSchema = z.enum(DEAL_TONES)
export type DealTone = z.infer<typeof dealToneSchema>

const line = (max: number) => z.string().trim().min(1).max(max)
const optionalLine = (max: number) => z.string().trim().max(max).optional()

/** Site paths (/images/x.jpg) or public Media Library URLs (Supabase storage), the only hosts next/image allows. */
export const dealImageSchema = z
  .string()
  .trim()
  .max(500)
  .regex(/^(\/(?!\/)[A-Za-z0-9._/-]+|https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/\S+)$/, 'Ảnh phải là đường dẫn trong website hoặc ảnh từ Media')

/**
 * Who an offer from a partner is meant for. Used as the filter chips of the
 * "Ưu đãi từ đối tác" block (labels and colours: lib/deals/deal-config.ts).
 */
export const PARTNER_SEGMENT_KEYS = ['doanh-nghiep-doan-the', 'khach-le-gia-dinh', 'moi-khach-hang'] as const
export const partnerSegmentSchema = z.enum(PARTNER_SEGMENT_KEYS)
export type PartnerSegment = z.infer<typeof partnerSegmentSchema>

/**
 * Who stands behind an offer that is not a Minh Việt tour:
 * - `nha-cung-cap`: a supplier whose service Minh Việt sells (hãng bay,
 *   khách sạn, khu vui chơi, bảo hiểm, du thuyền…);
 * - `doi-tac`: a business from another trade that offers its own voucher
 *   to Minh Việt's customers (Dr Green, FDI Work…).
 * Optional so offers saved before this field stay valid; when it is absent
 * the kind is guessed from the name (lib/deals/partner-kind.ts).
 */
export const PARTNER_KIND_KEYS = ['nha-cung-cap', 'doi-tac'] as const
export const partnerKindSchema = z.enum(PARTNER_KIND_KEYS)
export type PartnerKind = z.infer<typeof partnerKindSchema>

/**
 * Present only on an offer that a PARTNER gives (Yến sào, học viện, bia…),
 * so visitors see clearly who provides it. A deal without this block is a
 * Minh Việt Travel tour offer. Brief item 14.
 */
export const dealPartnerSchema = z
  .object({
    /** Nhà cung cấp or đối tác. Absent on offers saved before 09/12/2026. */
    kind: partnerKindSchema.optional(),
    /** Partner's name exactly as they want it shown. */
    name: line(120),
    /** Partner's official logo (only when Minh Việt has permission to use it). */
    logo: dealImageSchema.optional(),
    /** Partner's own site or page, shown as "Về đối tác". */
    website: safeHrefSchema.optional(),
    segment: partnerSegmentSchema,
    /** Đối tượng áp dụng, e.g. "Khách đặt tour Minh Việt Travel từ 01/12/2026". */
    audience: line(200),
    /** Cách nhận ưu đãi: one step per line. */
    howToClaim: z.array(line(300)).min(1).max(6),
  })
  .strict()

export type DealPartner = z.infer<typeof dealPartnerSchema>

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
    /** Set → "Ưu đãi từ đối tác"; absent → "Ưu đãi tour Minh Việt". */
    partner: dealPartnerSchema.optional(),
  })
  .strict()
  .refine((deal) => !deal.partner || deal.highlights.length > 0, {
    message: 'Ưu đãi đối tác cần ghi rõ quyền lợi khách nhận được',
    path: ['highlights'],
  })
  .refine((deal) => !deal.partner || deal.conditions.length > 0, {
    message: 'Ưu đãi đối tác cần ghi điều kiện áp dụng',
    path: ['conditions'],
  })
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
    heroImages: z.array(dealImageSchema).max(3).default([]),
    zaloGroupUrl: safeHrefSchema.optional(),
    zaloGroupName: optionalLine(80),
    zaloGroupPitch: optionalLine(300),
    hotline: optionalLine(20),
    /** Heading + intro of the Minh Việt tour offers block. */
    ownTitle: optionalLine(80),
    ownIntro: optionalLine(300),
    /** Heading + intro + footnote of the "Ưu đãi từ đối tác" block. */
    partnerTitle: optionalLine(80),
    partnerIntro: optionalLine(300),
    partnerNote: optionalLine(300),
    /** Small line above the partner block heading, and the label on each partner card. */
    partnerEyebrow: optionalLine(80),
    partnerCardLabel: optionalLine(40),
    /** Same texts for the "Ưu đãi từ nhà cung cấp" block (airlines, hotels, parks, insurance…). */
    supplierTitle: optionalLine(80),
    supplierIntro: optionalLine(300),
    supplierNote: optionalLine(300),
    supplierEyebrow: optionalLine(80),
    supplierCardLabel: optionalLine(40),
    /** First filter tab under the hero ("Tất cả"). */
    tabAllLabel: optionalLine(40),
  })
  .strict()

export type DealLanding = z.infer<typeof dealLandingSchema>
