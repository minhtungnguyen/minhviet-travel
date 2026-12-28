import { z } from 'zod'
import { SITE_URL } from '@/constants/seo'

/**
 * "Xuất hiện trên" on /about: newspapers, stations, associations and business
 * directories that mention Minh Việt. Edited in Admin → Nội dung trang → Giới thiệu.
 *
 * Added by hand on purpose, never collected from Tin tức: a post may cite a
 * newspaper story that is not about Minh Việt.
 */

const text = (max = 400) => z.string().trim().min(1).max(max)

export const MENTION_KINDS = ['press', 'tv', 'radio', 'association', 'directory'] as const
export type MentionKind = (typeof MENTION_KINDS)[number]

/** Tag and link text of each kind. Admin's dropdown shows the same tag. */
export const MENTION_KIND_TEXT: Record<MentionKind, { label: string; action: string }> = {
  press: { label: 'Báo chí', action: 'Đọc bài' },
  tv: { label: 'Truyền hình', action: 'Xem video' },
  radio: { label: 'Phát thanh', action: 'Nghe chương trình' },
  association: { label: 'Hội viên hiệp hội', action: 'Xem trang hội viên' },
  directory: { label: 'Danh bạ doanh nghiệp', action: 'Xem hồ sơ' },
}

const mentionSchema = z.object({
  kind: z.enum(MENTION_KINDS),
  outlet: text(120),
  title: text(200),
  /** Free text: some programmes only have a month. */
  date: z.string().trim().max(40).optional(),
  summary: z.string().trim().max(300).optional(),
  link: z
    .string()
    .trim()
    .max(1000)
    .regex(/^(\/(?!\/)|https?:\/\/)[^\s"'<>]*$/i, 'Link phải là đường dẫn trên web mình (bắt đầu bằng /) hoặc bắt đầu bằng https://'),
  image: z.object({ src: text(500), alt: text(200) }).optional(),
  imagePosition: z.enum(['top', 'center', 'bottom']).optional(),
})

export type MediaMention = z.infer<typeof mentionSchema>

export const mediaMentionsSchema = z.object({
  show: z.boolean(),
  eyebrow: text(60),
  title: text(160),
  description: z.string().trim().max(600).optional(),
  mentions: z.array(mentionSchema).max(24),
})

export type MediaMentions = z.infer<typeof mediaMentionsSchema>

export const mediaMentionsSeed: MediaMentions = {
  show: true,
  eyebrow: 'Báo đài, hiệp hội và danh bạ',
  title: 'Minh Việt Travel xuất hiện trên',
  mentions: [
    {
      kind: 'tv',
      outlet: 'THP · Điểm hẹn du lịch',
      date: 'Tháng 4/2026',
      title: 'Phỏng vấn THP: thực trạng du lịch 2026',
      summary: 'Chị Nguyễn Thị Thùy Anh, Giám đốc Điều hành, trả lời phỏng vấn.',
      link: '/tin-tuc/phong-van-thp-thuc-trang-du-lich-2026',
      image: { src: '/images/xuat-hien-tren/phong-van-thp.webp', alt: 'Chị Nguyễn Thị Thùy Anh, Giám đốc Điều hành Minh Việt Travel, trong bài phỏng vấn của THP' },
    },
    {
      kind: 'radio',
      outlet: 'Báo, Phát thanh và Truyền hình Hải Phòng',
      date: '18/12/2026',
      title: 'Xu hướng du lịch 2027 trên sóng FM',
      summary: 'Anh Nguyễn Minh Tùng, nhà sáng lập, là khách mời chương trình “Chuyển động du lịch”.',
      link: '/tin-tuc/xu-huong-du-lich-2027-tren-song-fm',
      image: { src: '/images/xuat-hien-tren/fm-xu-huong-2027.webp', alt: 'Anh Nguyễn Minh Tùng, nhà sáng lập Minh Việt Travel' },
    },
    {
      kind: 'press',
      outlet: 'Tạp chí Diễn đàn Doanh nghiệp',
      date: '14/02/2026',
      title: 'Góc nhìn về xu hướng “Tết di động”',
      summary: 'Chị Nguyễn Thị Thùy Anh trả lời phỏng vấn về du lịch dịp Tết.',
      link: '/tin-tuc/minh-viet-travel-chia-se-goc-nhin-ve-xu-huong-tet-di-dong-tren-tap-chi-dien-dan-doanh-nghiep',
      image: { src: '/images/xuat-hien-tren/dien-dan-doanh-nghiep-tet-di-dong.webp', alt: 'Chị Nguyễn Thị Thùy Anh tại văn phòng Minh Việt Travel, ảnh trên Tạp chí Diễn đàn Doanh nghiệp' },
    },
    {
      kind: 'association',
      outlet: 'Hiệp hội Du lịch thành phố Hải Phòng',
      title: 'Hội viên Hiệp hội Du lịch thành phố Hải Phòng',
      summary: 'Có tên trong danh bạ hội viên, thuộc Chi hội Lữ hành Hải Phòng.',
      link: 'https://hpta.vn/danh-ba/HV-0226',
    },
    {
      kind: 'directory',
      outlet: 'Trang Vàng Việt Nam',
      title: 'Hồ sơ công ty trên Trang Vàng Việt Nam',
      summary: 'Mã số thuế, địa chỉ, ngành nghề, dịch vụ. Thông tin do doanh nghiệp tự xác nhận.',
      link: 'https://trangvangvietnam.com/listings/1188048996/cong-ty-co-phan-thuong-mai-va-dich-vu-du-lich-minh-viet.html',
    },
  ],
}

/** Off or empty → the whole block is left out of the page. */
export function visibleMentions(content: MediaMentions): MediaMention[] {
  return content.show ? content.mentions : []
}

const OWN_HOST = new URL(SITE_URL).hostname.replace(/^www\./, '')

/** A full link to our own site (pasted from the address bar) opens like an internal path. */
export function resolveMentionLink(link: string): { href: string; external: boolean } {
  if (link.startsWith('/')) return { href: link, external: false }
  try {
    const url = new URL(link)
    if (url.hostname.replace(/^www\./, '') === OWN_HOST) return { href: `${url.pathname}${url.search}${url.hash}`, external: false }
  } catch {
    // Not a parsable URL: keep it as typed.
  }
  return { href: link, external: true }
}

/**
 * Company profiles for `sameAs` in the business JSON-LD. Only association
 * member pages and directories:
 * schema.org means "a page that identifies this business", which a news
 * story or a TV interview does not.
 */
export function companyProfileUrls(content: MediaMentions): string[] {
  return visibleMentions(content)
    .filter((m) => m.kind === 'association' || m.kind === 'directory')
    .map((m) => resolveMentionLink(m.link))
    .filter((l) => l.external)
    .map((l) => l.href)
}
