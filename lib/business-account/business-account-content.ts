import { z } from 'zod'

/**
 * Brief mục 18, giai đoạn 1 (phương án A, chủ dự án chọn 07/12/2026).
 *
 * The site has no customer portal yet: no customer companies, quotes,
 * bookings, itineraries or invoices in the database. So instead of a fake
 * "Tạo tài khoản" form, /tai-khoan-doanh-nghiep takes a real request for a
 * business account. It goes through the same lead pipeline as every other
 * form (form_submissions + email + Telegram) and a person follows up.
 *
 * /login is the staff sign-in (it always lands in /admin); its side panel
 * text lives in `staffLogin` so it is editable too.
 *
 * Copy rule: never promise portal features (theo dõi booking, hóa đơn,
 * quản lý hành trình) until they actually work.
 *
 * Edited in Admin → Nội dung trang → Tài khoản doanh nghiệp.
 */

const text = (max = 400) => z.string().trim().min(1).max(max)
const optionalText = (max: number) => z.string().trim().max(max).optional()

export const businessAccountContentSchema = z.object({
  seo: z.object({ title: text(120), description: text(300) }),
  page: z.object({
    eyebrow: text(60),
    title: text(160),
    intro: optionalText(600),
    image: z.object({ src: text(500), alt: text(200) }),
  }),
  /** "Quy trình" cards: what really happens after the request is sent. */
  steps: z.object({
    title: text(120),
    items: z.array(z.object({ title: text(80), text: text(300) })).min(1).max(5),
  }),
  form: z.object({
    title: text(120),
    note: optionalText(400),
    /** Options of "Nhu cầu chính". Plain labels; the label is what sales receives. */
    needs: z.array(text(80)).min(1).max(12),
    submitLabel: text(60),
    successTitle: text(120),
    /** Shown under the button and after sending: the real next step. */
    nextSteps: text(400),
    privacyNote: optionalText(400),
  }),
  /** /login, /forgot-password, /reset-password (staff only). */
  staffLogin: z.object({
    title: text(80),
    subtitle: text(200),
    panelText: text(240),
    customerPrompt: text(120),
    customerLinkLabel: text(80),
  }),
})

export type BusinessAccountContent = z.infer<typeof businessAccountContentSchema>

export { BUSINESS_ACCOUNT_PATH } from '@/lib/business-account/paths'

export const businessAccountSectionLabels: Record<keyof BusinessAccountContent, string> = {
  seo: 'SEO (tiêu đề, mô tả khi chia sẻ)',
  page: 'Đầu trang và ảnh',
  steps: 'Quy trình sau khi gửi (chỉ ghi việc Minh Việt thực sự làm)',
  form: 'Biểu mẫu yêu cầu cấp tài khoản',
  staffLogin: 'Trang Đăng nhập nội bộ (dành cho nhân viên)',
}

export const businessAccountContentSeed: BusinessAccountContent = {
  seo: {
    title: 'Yêu cầu cấp tài khoản doanh nghiệp | Minh Việt Travel',
    description:
      'Doanh nghiệp gửi thông tin để Minh Việt Travel liên hệ xác nhận và cử chuyên viên phụ trách riêng cho các chuyến đi, sự kiện của công ty.',
  },
  page: {
    eyebrow: 'Khách hàng doanh nghiệp',
    title: 'Yêu cầu cấp tài khoản doanh nghiệp',
    intro:
      'Tài khoản doanh nghiệp được cấp sau khi Minh Việt Travel liên hệ xác nhận thông tin công ty. Bạn gửi yêu cầu bên dưới, chuyên viên sẽ gọi lại để trao đổi nhu cầu và đầu mối làm việc.',
    image: { src: '/images/thuc-te/doan-nhat-ban-osaka.webp', alt: 'Đoàn khách doanh nghiệp do Minh Việt Travel tổ chức tại Osaka, Nhật Bản' },
  },
  steps: {
    title: 'Sau khi bạn gửi yêu cầu',
    items: [
      { title: 'Gửi thông tin công ty', text: 'Tên công ty, người liên hệ và nhu cầu chính. Mã số thuế giúp xuất hóa đơn đúng sau này, có thể bổ sung sau.' },
      { title: 'Chuyên viên gọi xác nhận', text: 'Minh Việt Travel liên hệ qua điện thoại hoặc Zalo để xác nhận thông tin và hỏi rõ kế hoạch của đoàn.' },
      { title: 'Nhận báo giá và chương trình', text: 'Chuyên viên phụ trách gửi báo giá, chương trình và hồ sơ chuyến đi cho doanh nghiệp qua email hoặc Zalo.' },
    ],
  },
  form: {
    title: 'Thông tin doanh nghiệp',
    note: 'Các mục có dấu * là bắt buộc.',
    needs: [
      'Tour doanh nghiệp, nghỉ mát công ty',
      'Sự kiện & MICE, hội nghị',
      'Team Building',
      'Đón tiếp chuyên gia, khách nước ngoài',
      'Vé máy bay, khách sạn cho công tác',
      'Vé vui chơi, khu giải trí cho đoàn',
      'Visa, bảo hiểm du lịch',
      'Nhu cầu khác',
    ],
    submitLabel: 'Gửi yêu cầu cấp tài khoản',
    successTitle: 'Đã nhận yêu cầu của doanh nghiệp',
    nextSteps: 'Chuyên viên Minh Việt Travel sẽ gọi lại trong giờ làm việc để xác nhận thông tin. Cần gấp, bạn gọi hotline hoặc nhắn Zalo.',
    privacyNote: 'Thông tin chỉ dùng để Minh Việt Travel liên hệ và tư vấn cho doanh nghiệp của bạn.',
  },
  staffLogin: {
    title: 'Đăng nhập nội bộ',
    subtitle: 'Dành cho nhân viên Minh Việt Travel.',
    panelText: 'Khu vực quản trị website và tiếp nhận yêu cầu của khách hàng.',
    customerPrompt: 'Bạn là khách doanh nghiệp?',
    customerLinkLabel: 'Gửi yêu cầu cấp tài khoản',
  },
}
