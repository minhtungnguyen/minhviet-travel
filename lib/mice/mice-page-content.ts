import { z } from 'zod'

/**
 * The editable part of /mice, in Admin → Nội dung trang → Sự kiện & MICE
 * (cms_pages slug `mice`). For now only the "Dự án minh họa" block: Minh Việt
 * will send photos of a real group (brief item 03, answer of 30/11/2026).
 * Until then the block says plainly that it is an illustration.
 */
const text = (max = 400) => z.string().trim().min(1).max(max)
const image = z.object({ src: text(500), alt: text(200) })

export const micePageContentSchema = z.object({
  caseStudy: z.object({
    eyebrow: text(60),
    title: text(160),
    studyTitle: text(160),
    industry: text(120),
    groupSize: text(60),
    objective: text(400),
    solution: text(400),
    components: z.array(text(80)).min(1).max(10),
    coverImage: image,
    gallery: z.array(image).max(6),
    disclaimer: text(300),
  }),
})

export type MicePageContent = z.infer<typeof micePageContentSchema>

export const micePageContentSeed: MicePageContent = {
  caseStudy: {
    eyebrow: 'Dự án minh họa',
    title: 'Một chương trình được dựng lên như thế nào',
    studyTitle: 'Company Trip gắn kết đội ngũ sau tái cấu trúc',
    industry: 'Sản xuất công nghiệp',
    groupSize: '150–200 khách',
    objective: 'Gắn kết đội ngũ và tái tạo tinh thần làm việc sau giai đoạn tái cấu trúc nội bộ.',
    solution: 'Company Trip 3 ngày 2 đêm kết hợp Team Building bãi biển và Gala Dinner theo chủ đề riêng.',
    components: ['Khách sạn 4 sao', 'Team Building bãi biển', 'Gala Dinner chủ đề', 'MC dẫn chương trình', 'Xe đưa đón trọn tuyến'],
    coverImage: { src: '/images/ho-so-nang-luc/hero.webp', alt: 'Ảnh minh họa: đoàn khách doanh nghiệp tham gia team building bãi biển' },
    gallery: [
      { src: '/images/ho-so-nang-luc/doanh-nghiep-1.webp', alt: 'Ảnh minh họa: team building trên bãi cỏ' },
      { src: '/images/ho-so-nang-luc/doanh-nghiep-4.webp', alt: 'Ảnh minh họa: gala dinner tổng kết' },
      { src: '/images/ho-so-nang-luc/doi-tac-1.webp', alt: 'Ảnh minh họa: hội trường sự kiện doanh nghiệp' },
    ],
    disclaimer: 'Đây là dự án minh họa cách Minh Việt dựng một chương trình; ảnh dùng để minh họa, thông tin doanh nghiệp được ẩn danh.',
  },
}
