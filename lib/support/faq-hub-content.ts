import { z } from 'zod'

/**
 * Text and photo of /hoi-dap (Câu hỏi thường gặp), edited in Admin → Nội
 * dung trang → "Hỏi đáp (trang chung)". The questions themselves live in
 * Admin → Hỏi đáp: "Hỏi đáp chung" plus the Vé máy bay, Visa and Bảo hiểm
 * lists, so one answer is written once and shows on both its service page
 * and here.
 */

const text = (max = 400) => z.string().trim().min(1).max(max)
const image = z.object({ src: text(500), alt: text(200) })
const topic = z.object({ title: text(80), description: text(300), linkLabel: text(60) })

export const faqHubContentSchema = z.object({
  seo: z.object({ title: text(120), description: text(300) }),
  hero: z.object({ eyebrow: text(60), title: text(160), description: text(400), image }),
  topics: z.object({
    general: topic,
    flight: topic,
    /** Câu hỏi lấy từ Hỏi đáp của trang /ve-vui-choi. */
    tickets: topic,
    visa: topic,
    insurance: topic,
  }),
  contact: z.object({ title: text(160), description: text(400), formLabel: text(60), contactLabel: text(60) }),
})

export type FaqHubContent = z.infer<typeof faqHubContentSchema>

export const faqHubContentSeed: FaqHubContent = {
  seo: {
    title: 'Câu hỏi thường gặp | Minh Việt Travel',
    description:
      'Giải đáp về cách liên hệ, tư vấn tour đoàn, tour ghép, vé máy bay, vé vui chơi, visa và bảo hiểm du lịch tại Minh Việt Travel.',
  },
  hero: {
    eyebrow: 'Hỗ trợ khách hàng',
    title: 'Câu hỏi thường gặp',
    description:
      'Những điều khách hàng hay hỏi Minh Việt, gom về một chỗ. Chưa thấy câu trả lời, bạn gọi hotline hoặc nhắn Zalo để chuyên viên giải đáp.',
    image: { src: '/images/thuc-te/hop-van-phong.webp', alt: 'Đội ngũ Minh Việt Travel trao đổi tại văn phòng' },
  },
  topics: {
    general: {
      title: 'Liên hệ & dịch vụ',
      description: 'Cách liên hệ, các bước sau khi gửi yêu cầu và các dịch vụ Minh Việt nhận.',
      linkLabel: 'Gửi yêu cầu tư vấn',
    },
    flight: {
      title: 'Vé máy bay',
      description: 'Đặt vé, thanh toán, đổi hoàn, hành lý và giấy tờ khi bay.',
      linkLabel: 'Xem trang Vé máy bay',
    },
    tickets: {
      title: 'Vé vui chơi',
      description: 'Đặt vé khu vui chơi, công viên chủ đề và vé cho đoàn.',
      linkLabel: 'Xem trang Vé vui chơi',
    },
    visa: {
      title: 'Visa',
      description: 'Hồ sơ, thời gian chuẩn bị và các nước Minh Việt hỗ trợ làm visa.',
      linkLabel: 'Xem trang Visa',
    },
    insurance: {
      title: 'Bảo hiểm du lịch',
      description: 'Quyền lợi, cách mua và các bước khi cần bồi thường.',
      linkLabel: 'Xem trang Bảo hiểm',
    },
  },
  contact: {
    title: 'Chưa thấy câu trả lời bạn cần?',
    description: 'Gọi hotline, nhắn Zalo hoặc để lại yêu cầu, chuyên viên Minh Việt sẽ liên hệ lại với bạn.',
    formLabel: 'Gửi yêu cầu tư vấn',
    contactLabel: 'Trang Liên hệ',
  },
}
