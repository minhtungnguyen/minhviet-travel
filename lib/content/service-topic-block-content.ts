import { z } from 'zod'

/**
 * Chữ của khối "bài viết theo dịch vụ" trên các trang dịch vụ, sửa ở
 * Admin → Nội dung trang → "Bài viết theo trang dịch vụ". Which articles
 * appear is decided by the articles' "Chủ đề dịch vụ liên quan" (Admin →
 * Tin tức), never by this copy. One section per page that renders the
 * block (lib/content/service-topic-routes.ts `blockKey`).
 */

const text = (max: number) => z.string().trim().min(1).max(max)

const blockSchema = z.object({
  /** Tắt thì khối ẩn hẳn trên trang này. */
  enabled: z.boolean(),
  eyebrow: text(40),
  title: text(90),
  intro: z.string().trim().max(240),
  /** Số bài tối đa (1–6). Không có bài phù hợp thì khối tự ẩn. */
  limit: z.number().int().min(1).max(6),
  /** Nhãn liên kết "xem thêm" tới chuyên mục Tin tức; để trống thì không hiện. */
  moreLabel: z.string().trim().max(60),
  /** Đường dẫn của liên kết "xem thêm" (bắt đầu bằng /tin-tuc). */
  moreHref: z.string().trim().max(120).regex(/^(\/tin-tuc(\/[a-z0-9-]+)?)?$/, 'Đường dẫn phải bắt đầu bằng /tin-tuc'),
})

export const serviceTopicBlockContentSchema = z.object({
  veMayBay: blockSchema,
  veVuiChoi: blockSchema,
  /** Ghi chú trên trang bài khi đã qua "Hiển thị đến". {date} = ngày hết hạn. */
  expiredNotice: z.object({ text: text(240) }),
})

export type ServiceTopicBlockContent = z.infer<typeof serviceTopicBlockContentSchema>
export type ServiceTopicBlock = ServiceTopicBlockContent['veMayBay']

export const SERVICE_TOPIC_BLOCK_CMS_KEY = 'bai-viet-theo-dich-vu'

export const serviceTopicBlockSectionLabels: Record<keyof ServiceTopicBlockContent, string> = {
  veMayBay: 'Trang Vé máy bay (/ve-may-bay)',
  veVuiChoi: 'Trang Vé vui chơi (/ve-vui-choi)',
  expiredNotice: 'Ghi chú bài đã hết hạn hiển thị',
}

export const serviceTopicBlockContentSeed: ServiceTopicBlockContent = {
  veMayBay: {
    enabled: true,
    eyebrow: 'Cẩm nang vé máy bay',
    title: 'Đọc trước khi chọn chuyến bay',
    intro: 'Kinh nghiệm chọn hành trình, hạng vé, hành lý và đặt vé cho đoàn do đội ngũ Minh Việt Travel biên soạn.',
    limit: 3,
    moreLabel: 'Xem tất cả bài về vé máy bay',
    moreHref: '/tin-tuc/ve-may-bay',
  },
  veVuiChoi: {
    enabled: true,
    eyebrow: 'Cẩm nang vé vui chơi',
    title: 'Đọc trước khi đi khu vui chơi',
    intro: 'Kinh nghiệm chọn vé, giờ mở cửa và trải nghiệm tại các khu vui chơi, công viên chủ đề do đội ngũ Minh Việt Travel biên soạn.',
    limit: 3,
    moreLabel: 'Xem tất cả bài về vé vui chơi',
    moreHref: '/tin-tuc/ve-vui-choi',
  },
  expiredNotice: {
    text: 'Thông tin trong bài có thời hạn đến {date} và có thể đã thay đổi. Liên hệ Minh Việt Travel để được cập nhật trước khi đặt dịch vụ.',
  },
}
