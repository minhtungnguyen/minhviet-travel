import { z } from 'zod'

/**
 * /tuyen-dung (footer "Về chúng tôi" → Tuyển dụng, brief mục 17), edited in
 * Admin → Nội dung trang → Tuyển dụng (cms_pages slug `tuyen-dung`). A CMS
 * page rather than a Tin tức article: no database row, no seed, and the
 * on/off switch works like the footer policy pages.
 *
 * Off ("Hiện trên website" unticked) or no post = the URL answers 404, the
 * page leaves the sitemap and the footer link hides.
 *
 * Copy rule (owner 06/12/2026): never state a commission rate, an income
 * figure or a head count. Those are discussed one to one.
 */

const text = (max = 400) => z.string().trim().min(1).max(max)
const optionalText = (max: number) => z.string().trim().max(max).optional()

export const careersPostSchema = z.object({
  title: text(160),
  /** Small label above the title, e.g. "Cộng tác viên · Làm online". */
  tag: optionalText(60),
  summary: text(600),
  /** Blank line = new paragraph; a line starting with "- " = bullet. */
  sections: z.array(z.object({ heading: text(160), body: text(4000) })).min(1).max(12),
})

export const careersPageContentSchema = z.object({
  seo: z.object({ title: text(120), description: text(300) }),
  page: z.object({
    /** Off = page answers 404 and the footer link is hidden. */
    published: z.boolean(),
    eyebrow: text(60),
    title: text(160),
    intro: optionalText(600),
    image: z.object({ src: text(500), alt: text(200) }),
  }),
  posts: z.array(careersPostSchema).max(10),
  /** Sign-up box beside the post. Hotline and Zalo come from Admin → Cài đặt → Công ty. */
  apply: z.object({
    title: text(120),
    note: optionalText(400),
    formLabel: text(60),
    formHref: text(300),
    zaloLabel: text(60),
    hotlineLabel: text(60),
  }),
})

export type CareersPageContent = z.infer<typeof careersPageContentSchema>

export const careersPageContentSeed: CareersPageContent = {
  seo: {
    title: 'Tuyển dụng | Minh Việt Travel',
    description: 'Minh Việt Travel tìm cộng tác viên giới thiệu khách du lịch: làm online, chủ động thời gian, hoa hồng cho mỗi đơn hàng thành công.',
  },
  page: {
    published: true,
    eyebrow: 'Tuyển dụng',
    title: 'Cùng Minh Việt Travel mang những chuyến đi tốt đến nhiều người hơn',
    intro: 'Hiện Minh Việt Travel đang tìm cộng tác viên. Nếu bạn quen nhiều người hay đi du lịch, hoặc thường lo chuyến đi cho cơ quan, đây là việc có thể làm song song với công việc chính.',
    image: { src: '/images/thuc-te/hop-van-phong.webp', alt: 'Buổi họp của đội ngũ Minh Việt Travel tại văn phòng công ty' },
  },
  posts: [
    {
      title: 'Cộng tác viên giới thiệu khách du lịch',
      tag: 'Cộng tác viên · Làm online',
      summary:
        'Bạn có người thân, bạn bè, đồng nghiệp hay doanh nghiệp đang tính chuyện đi chơi, đi công tác? Giới thiệu họ với Minh Việt Travel và nhận hoa hồng khi đơn hàng hoàn tất.',
      sections: [
        {
          heading: 'Bạn sẽ làm gì',
          body: 'Giới thiệu khách có nhu cầu đặt tour, vé máy bay, khách sạn, du thuyền, visa hoặc tổ chức chuyến đi, sự kiện cho công ty. Phần tư vấn chi tiết, báo giá và điều hành chuyến đi do đội ngũ Minh Việt Travel lo.\n\nKhông cần kinh nghiệm làm du lịch và không phải đến văn phòng.',
        },
        {
          heading: 'Quyền lợi',
          body: '- Hoa hồng cao cho mỗi đơn hàng thành công; mức cụ thể trao đổi trực tiếp khi bạn đăng ký\n- Làm online qua điện thoại, chủ động thời gian\n- Được hướng dẫn về sản phẩm và cách giới thiệu, có người của Minh Việt hỗ trợ khi khách cần tư vấn kỹ\n- Được cập nhật chương trình ưu đãi mới để gửi cho khách của mình',
        },
        {
          heading: 'Phù hợp với',
          body: '- Người phụ trách hành chính, công đoàn hay lo các chuyến đi của cơ quan\n- Người làm bán hàng, bảo hiểm, bất động sản đã có sẵn khách quen\n- Sinh viên, người làm tự do muốn có thêm thu nhập',
        },
        {
          heading: 'Cách đăng ký',
          body: 'Gửi họ tên và số điện thoại qua form tư vấn, ghi "Đăng ký cộng tác viên" ở ô lời nhắn. Bạn cũng có thể nhắn Zalo hoặc gọi hotline. Minh Việt Travel sẽ gọi lại để trao đổi chính sách và hướng dẫn bắt đầu.',
        },
      ],
    },
  ],
  apply: {
    title: 'Đăng ký cộng tác viên',
    note: 'Chọn cách nào tiện cho bạn. Minh Việt Travel sẽ liên hệ lại trong giờ làm việc.',
    formLabel: 'Gửi thông tin qua form',
    formHref: '/contact#form-tu-van',
    zaloLabel: 'Nhắn Zalo',
    hotlineLabel: 'Gọi hotline',
  },
}

/** The page (and its footer link) shows only when switched on and it has a post. */
export function isCareersLive(content: Pick<CareersPageContent, 'page' | 'posts'>): boolean {
  return content.page.published && content.posts.length > 0
}
