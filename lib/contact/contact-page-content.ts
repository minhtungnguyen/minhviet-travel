import { z } from 'zod'

/**
 * Text of /contact, edited in Admin → Nội dung trang → "Liên hệ". Address,
 * phones, email, office hours, Zalo and QR codes are not here: they come
 * from Admin → Cài đặt → Công ty, the same source as the footer and the
 * contact bar (brief mục 11, 12).
 */

const text = (max = 400) => z.string().trim().min(1).max(max)
const image = z.object({ src: text(500), alt: text(200) })

export const contactPageContentSchema = z.object({
  seo: z.object({ title: text(120), description: text(300) }),
  hero: z.object({ eyebrow: text(60), title: text(160), description: text(400), image: image.optional() }),
  infoCard: z.object({ eyebrow: text(60) }),
  channels: z.object({ title: text(120), description: text(400) }),
  map: z.object({ title: text(120), description: text(400) }),
})

export type ContactPageContent = z.infer<typeof contactPageContentSchema>

export const contactPageContentSeed: ContactPageContent = {
  seo: {
    title: 'Liên hệ | Minh Việt Travel',
    description: 'Kết nối với đội ngũ chuyên viên tư vấn giải pháp du lịch doanh nghiệp & MICE của Minh Việt Travel.',
  },
  hero: {
    eyebrow: 'Liên hệ',
    title: 'Kết nối với đội ngũ chuyên viên Minh Việt',
    description: 'Chia sẻ nhu cầu của bạn — chuyên viên tư vấn sẽ phản hồi trong vòng 24 giờ làm việc.',
  },
  infoCard: { eyebrow: 'Thông tin liên hệ' },
  channels: {
    title: 'Kết nối nhanh với Minh Việt',
    description:
      'Nhắn Zalo cho chuyên viên, vào nhóm ưu đãi, theo dõi Zalo OA và Fanpage, hoặc mở bản đồ chỉ đường tới văn phòng. Trên máy tính, bạn quét mã bằng điện thoại.',
  },
  map: {
    title: 'Đường tới văn phòng',
    description: 'Bấm Chỉ đường để Google Maps dẫn đường từ chỗ bạn tới văn phòng.',
  },
}
