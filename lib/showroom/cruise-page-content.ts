import { z } from 'zod'
import { SHOWROOM_CONFIG } from '@/lib/showroom/showroom-config'
import { SHOWROOM_EDITORIAL } from '@/lib/showroom/showroom-content'

/**
 * Every word and image on /cruises that is not a ship, edited in
 * Admin → Nội dung trang → Du thuyền (cms_pages slug `cruises`).
 * Ships and areas (vịnh, tuyến sông) stay in Admin → Showroom.
 *
 * Brief item 15: the listing is split into two groups, "Du thuyền biển &
 * vịnh" and "Du thuyền sông". An area belongs to the river group when its
 * `region` is "Sông" (see lib/showroom/cruise-groups.ts); the headings and
 * the text for a river route that has no ship yet live here.
 *
 * Rules from the brief: no ship names, schedules or prices that Minh Việt
 * has not confirmed; counts come from the data, never typed in.
 */

const text = (max = 400) => z.string().trim().min(1).max(max)
const image = z.object({ src: text(500), alt: text(200) })

const groupSchema = z.object({
  eyebrow: text(60),
  title: text(160),
  description: text(400),
  /** Label under the hero count, e.g. "vùng biển", "tuyến sông". */
  countLabel: text(40),
})

export const cruisePageContentSchema = z.object({
  seo: z.object({ title: text(120), description: text(300) }),
  hero: z.object({
    eyebrow: text(60),
    title: text(200),
    description: text(400),
    /** Used when no ship has a real photo yet, and as the share image. */
    image,
    /** Label under the ship count in the hero. */
    itemCountLabel: text(40),
  }),
  seaGroup: groupSchema,
  riverGroup: groupSchema.extend({
    /** Badge on a river route that has no ship listed yet. */
    pendingBadge: text(60),
    /** Line on that card telling the visitor what happens next. */
    pendingNote: text(300),
    ctaLabel: text(40),
    /**
     * Credit line under the river cards for sample photos that need one
     * (Creative Commons). Clear it once the photos are replaced with the
     * suppliers' own in Admin → Showroom.
     */
    photoCredit: z.string().trim().max(600).optional(),
  }),
  guide: z.object({
    eyebrow: text(60),
    title: text(160),
    intro: text(600),
    cards: z
      .array(
        z.object({
          title: text(80),
          subtitle: text(160),
          points: z.array(text(200)).min(1).max(6),
          /** Slug of the area the card links to (#anchor). Leave empty for no link. */
          areaSlug: z.string().trim().max(120).optional(),
        }),
      )
      .max(4),
  }),
  audiences: z.object({
    title: text(120),
    items: z
      .array(
        z.object({
          title: text(80),
          description: text(400),
          /** Slug of a ship to suggest; only shown when that ship is published. */
          suggestSlug: z.string().trim().max(120).optional(),
          suggestReason: z.string().trim().max(200).optional(),
        }),
      )
      .max(8),
  }),
  steps: z.array(z.object({ title: text(80), description: text(300) })).max(6),
  faqs: z.array(z.object({ question: text(200), answer: text(1200) })).max(16),
})

export type CruisePageContent = z.infer<typeof cruisePageContentSchema>

const defaults = SHOWROOM_EDITORIAL.CRUISE
const config = SHOWROOM_CONFIG.CRUISE

export const cruisePageContentSeed: CruisePageContent = {
  seo: {
    title: 'Du thuyền Hạ Long, Lan Hạ, Phú Quốc và du thuyền sông | Minh Việt Travel',
    description:
      'Showroom du thuyền của Minh Việt Travel: du thuyền biển và vịnh ở Hạ Long, Lan Hạ, Nha Trang, Phú Quốc; du thuyền sông Sài Gòn, sông Hàn, sông Hương. Xem tàu, cabin, lịch trình và nhận báo giá theo đoàn.',
  },
  hero: {
    eyebrow: config.heroEyebrow,
    title: 'Du thuyền trên vịnh biển và trên các dòng sông',
    description:
      'Xem từng tàu: cabin, tiện ích và lịch trình. Giá du thuyền thay đổi theo mùa và số khách, nên Minh Việt báo giá riêng cho từng đoàn, thường trong ngày.',
    image: { src: config.heroImage, alt: 'Du thuyền trên vịnh Hạ Long' },
    itemCountLabel: 'du thuyền',
  },
  seaGroup: {
    eyebrow: 'Du thuyền biển & vịnh',
    title: 'Ngủ đêm hoặc đi trong ngày trên vịnh',
    description: 'Các tàu Minh Việt hay đặt ở Hạ Long, Lan Hạ, Nha Trang và Phú Quốc. Bấm vào từng tàu để xem cabin, tiện ích và lịch trình.',
    countLabel: 'vùng biển',
  },
  riverGroup: {
    eyebrow: 'Du thuyền sông',
    title: 'Một buổi tối trên sông giữa lòng thành phố',
    description:
      'Du thuyền sông hợp với buổi tối tự do của đoàn hoặc gia đình: ăn tối, ngắm thành phố lên đèn từ mặt nước. Minh Việt đang cập nhật danh sách tàu cho từng tuyến; trong lúc chờ, gửi ngày đi và số khách để được tư vấn tàu phù hợp.',
    countLabel: 'tuyến sông',
    pendingBadge: 'Đang cập nhật tàu',
    pendingNote: 'Gửi ngày đi và số khách, Minh Việt gợi ý tàu và báo giá theo đúng ngày.',
    ctaLabel: 'Nhận tư vấn',
    photoCredit:
      'Ảnh minh họa từ Wikimedia Commons: sông Sài Gòn – RG72 (CC BY-SA 4.0); sông Hàn – Daderot (CC0); sông Hương – Christophe95 (CC BY-SA 4.0).',
  },
  guide: {
    eyebrow: 'Chọn vịnh',
    title: defaults.guideTitle ?? 'Nên chọn vịnh nào?',
    intro: defaults.guideIntro ?? '',
    cards: defaults.guides,
  },
  audiences: { title: defaults.audienceTitle, items: defaults.audiences },
  steps: defaults.steps,
  faqs: [
    ...defaults.faqs,
    {
      question: 'Du thuyền sông khác du thuyền vịnh thế nào?',
      answer:
        'Du thuyền sông chạy trong thành phố, thường là chuyến vài tiếng vào buổi tối, có bữa tối và ngắm cảnh hai bên bờ, không ngủ lại trên tàu. Du thuyền vịnh đi xa hơn, có chuyến trong ngày hoặc ngủ đêm trong cabin.',
    },
  ],
}
