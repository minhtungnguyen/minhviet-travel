import { z } from 'zod'

/**
 * "Đồng ý cookie" (Luật Bảo vệ dữ liệu cá nhân 91/2025, hiệu lực 01/01/2026):
 * the bar asking visitors before Google Analytics / Tag Manager may run.
 * All text is edited in Admin → Nội dung trang → "Thanh đồng ý cookie";
 * the seed below is shown until something is published. No database change.
 */

const label = z.string().trim().min(1, 'Cần nhập chữ').max(40)

export const consentContentSchema = z.object({
  settings: z.object({
    /** Off = the bar is hidden AND Google tags never load (nothing is measured). */
    showBar: z.boolean(),
  }),
  bar: z.object({
    title: z.string().trim().min(1, 'Cần nhập chữ').max(80),
    message: z.string().trim().min(1, 'Cần nhập chữ').max(400),
    acceptLabel: label,
    rejectLabel: label,
    policyLabel: label,
    /** Usually the privacy page. */
    policyHref: z.string().trim().min(1).max(300).regex(/^(\/|https:\/\/)/, 'Link bắt đầu bằng / hoặc https://'),
  }),
  footer: z.object({
    /** Link in the footer bottom bar that opens the bar again. */
    reopenLabel: label,
  }),
})

export type ConsentContent = z.infer<typeof consentContentSchema>

export const CONSENT_CMS_KEY = 'dong-y-cookie'

export const consentSectionLabels: Record<keyof ConsentContent, string> = {
  settings: 'Bật / tắt thanh hỏi đồng ý',
  bar: 'Thanh hỏi đồng ý (cuối màn hình, lần đầu khách vào web)',
  footer: 'Link mở lại thanh ở cuối trang',
}

export const consentContentSeed: ConsentContent = {
  settings: { showBar: true },
  bar: {
    title: 'Minh Việt Travel dùng cookie thống kê',
    message:
      'Chúng tôi dùng Google Analytics để biết trang nào hữu ích với khách và cải thiện website. Chỉ bật khi bạn đồng ý; bạn có thể đổi lựa chọn bất cứ lúc nào ở cuối trang.',
    acceptLabel: 'Đồng ý',
    rejectLabel: 'Từ chối',
    policyLabel: 'Chính sách bảo mật',
    policyHref: '/chinh-sach-bao-mat',
  },
  footer: { reopenLabel: 'Cài đặt cookie' },
}
