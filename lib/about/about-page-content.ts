import { z } from 'zod'
import { mediaMentionsSchema, mediaMentionsSeed } from '@/lib/about/media-mentions'

/**
 * Everything written on /about (Giới thiệu), as one validated document,
 * edited in Admin → Nội dung trang → Giới thiệu (cms_pages slug `about`).
 * Each top-level key is one section; an invalid published section falls
 * back to this seed.
 *
 * Kept out of here on purpose: the company facts (legal name, founding
 * date, brand year, licence date, profile PDF). Those live in Admin →
 * Cài đặt → Công ty so the homepage, footer, JSON-LD and this page can
 * never say different things (brief item 02).
 *
 * Also kept out (brief item 17, one source each):
 * - Tầm nhìn, Sứ mệnh, Giá trị cốt lõi: Admin → Nội dung trang → Hồ sơ năng
 *   lực → "Tầm nhìn, sứ mệnh, giá trị cốt lõi". /about#vision shows that block.
 * - The CEO message and portrait: Admin → Nội dung trang → Trang chủ →
 *   "Hành trình & năng lực" → Thông điệp từ lãnh đạo.
 *
 * Copy rules (brief items 02, 03 and 17): no "N năm" count for the brand, no
 * claim that a licence is being applied for, no unverified figures, no
 * boastful "hàng đầu".
 */

const text = (max = 400) => z.string().trim().min(1).max(max)
const image = z.object({ src: text(500), alt: text(200) })

export const aboutPageContentSchema = z.object({
  seo: z.object({ title: text(120), description: text(300) }),
  hero: z.object({ eyebrow: text(60), title: text(160), description: text(400), image }),
  story: z.object({ eyebrow: text(60), title: text(160), description: text(800), image }),
  milestones: z.object({
    eyebrow: text(60),
    title: text(160),
    foundedLabel: text(160),
    brandLabel: text(160),
    licenseLabel: text(160),
  }),
  /** Stat tiles: the numbers come from Trang chủ → "Dải số liệu & đối tác" (one source). */
  whyChoose: z.object({ eyebrow: text(60), title: text(160), description: text(600) }),
  /** Heading above the CEO message card (the message itself: Trang chủ → Thông điệp từ lãnh đạo). */
  leadership: z.object({ eyebrow: text(60), title: text(160), description: z.string().trim().max(600).optional() }),
  /**
   * Đội ngũ (#doi-ngu). Off until Minh Việt has an approved list: while off
   * or empty the block is not rendered and the footer link "Đội ngũ" hides.
   */
  team: z.object({
    show: z.boolean(),
    eyebrow: text(60),
    title: text(160),
    description: z.string().trim().max(600).optional(),
    members: z
      .array(z.object({ name: text(80), role: text(120), image: image.optional() }))
      .max(40),
  }),
  /** Xuất hiện trên (#xuat-hien-tren): newspapers, stations, directories. */
  mediaMentions: mediaMentionsSchema,
})

export type AboutPageContent = z.infer<typeof aboutPageContentSchema>

export const aboutPageContentSeed: AboutPageContent = {
  seo: {
    title: 'Giới thiệu | Minh Việt Travel',
    description:
      'Minh Việt Travel là thương hiệu của Công ty Cổ phần Thương mại và Dịch vụ Du lịch Minh Việt (thành lập 2013): tour doanh nghiệp, MICE, sự kiện và dịch vụ du lịch tại Hải Phòng.',
  },
  hero: {
    eyebrow: 'Về Minh Việt',
    title: 'Đối tác du lịch của doanh nghiệp và tổ chức',
    description:
      'Minh Việt Travel đồng hành cùng doanh nghiệp, tổ chức, khu công nghiệp FDI và cơ quan nhà nước trong các hành trình du lịch, công tác và sự kiện.',
    image: { src: '/images/ho-so-nang-luc/hero.webp', alt: 'Đoàn khách Minh Việt Travel chơi team building trên bãi biển' },
  },
  story: {
    eyebrow: 'Dấu ấn Minh Việt',
    title: 'Từ công ty lữ hành Hải Phòng đến thương hiệu Minh Việt Travel',
    description:
      'Công ty Cổ phần Thương mại và Dịch vụ Du lịch Minh Việt thành lập tại Hải Phòng. Năm 2022, công ty xây dựng thương hiệu Minh Việt Travel, tập trung vào tour doanh nghiệp, MICE, sự kiện và các dịch vụ du lịch đi kèm.',
    image: { src: '/images/thuc-te/hop-van-phong.webp', alt: 'Buổi họp của đội ngũ Minh Việt Travel tại văn phòng công ty' },
  },
  milestones: {
    eyebrow: 'Các mốc chính',
    title: 'Thông tin doanh nghiệp',
    foundedLabel: 'Công ty thành lập',
    brandLabel: 'Thương hiệu Minh Việt Travel hình thành',
    licenseLabel: 'Được cấp Giấy phép kinh doanh dịch vụ lữ hành nội địa',
  },
  whyChoose: {
    eyebrow: 'Vì sao chọn Minh Việt',
    title: 'Hơn 50 doanh nghiệp đã chọn đi cùng Minh Việt',
    description:
      'Chúng tôi nghe kỹ nhu cầu, lên chương trình cẩn thận và có người điều hành theo đoàn suốt chuyến đi.',
  },
  leadership: {
    eyebrow: 'Lãnh đạo',
    title: 'Thông điệp từ Giám đốc Điều hành',
  },
  // Owner 06/12/2026: not shown yet (team still small). Tick "Hiện trên
  // website" and add members when ready.
  team: {
    show: false,
    eyebrow: 'Đội ngũ',
    title: 'Những người đi cùng đoàn của bạn',
    members: [],
  },
  mediaMentions: mediaMentionsSeed,
}

/** The Đội ngũ block (and its footer link) shows only when switched on and it has people. */
export function isTeamLive(content: Pick<AboutPageContent, 'team'>): boolean {
  return content.team.show && content.team.members.length > 0
}
