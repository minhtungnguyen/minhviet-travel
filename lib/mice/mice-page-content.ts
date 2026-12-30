import { z } from 'zod'
import { miceLandingContentSeed as legacy } from '@/lib/mice/mice-data'

/**
 * Everything on /mice, edited in Admin → Nội dung trang → Sự kiện & MICE
 * (cms_pages slug `mice`). Brief mục 16 đợt 2 moved the whole page here;
 * before that only "Dự án minh họa" was editable. The seed is built from
 * the page's original text (lib/mice/mice-data.ts) so nothing changes on
 * screen until someone publishes an edit.
 *
 * "Dự án minh họa": Minh Việt will send photos of a real group (brief
 * item 03, answer of 30/11/2026). Until then the block says plainly that
 * it is an illustration.
 */
const text = (max = 400) => z.string().trim().min(1).max(max)
const optionalText = (max = 400) => z.string().trim().max(max)
const image = z.object({ src: text(500), alt: text(200) })
const link = z.object({ label: text(60), href: text(300) })
const slug = z.string().regex(/^[a-z0-9-]+$/, 'Chỉ dùng chữ thường không dấu, số và dấu gạch ngang')
const heading = { eyebrow: text(60), title: text(160), description: optionalText(500) }

export const MICE_SOLUTION_TYPES = ['meeting', 'incentive', 'conference', 'event'] as const

export const micePageContentSchema = z.object({
  seo: z.object({ title: text(120), description: text(300), ogImage: text(500) }),
  hero: z.object({
    eyebrow: text(60),
    /** Xuống dòng (Enter) để ngắt tiêu đề thành hai dòng. */
    headline: text(200),
    supportingCopy: text(500),
    primaryCta: link,
    secondaryCta: link,
    image,
  }),
  /** "MICE là gì": heading only; the four cards come from `solutions`. */
  definition: z.object(heading),
  objectives: z.object({
    ...heading,
    items: z
      .array(z.object({ id: slug, title: text(80), description: text(300), href: optionalText(300) }))
      .min(1)
      .max(12),
  }),
  solutions: z.object({
    ...heading,
    items: z
      .array(
        z.object({
          /** Also the anchor (#meeting, #incentive…) other blocks link to. Do not change. */
          type: z.enum(MICE_SOLUTION_TYPES),
          termEn: text(60),
          displayName: text(120),
          objective: text(400),
          audienceFit: text(300),
          applications: z.array(text(60)).min(1).max(8),
          typicalComponents: z.array(text(60)).min(1).max(8),
          ctaLabel: text(40),
          image,
        }),
      )
      .min(1)
      .max(4),
  }),
  benefits: z.object({
    ...heading,
    categories: z.array(z.object({ id: slug, title: text(60), items: z.array(text(80)).min(1).max(8) })).min(1).max(6),
  }),
  process: z.object({
    ...heading,
    steps: z.array(z.object({ title: text(80), description: text(300), outputs: z.array(text(80)).max(6) })).min(1).max(8),
  }),
  components: z.object({
    ...heading,
    groups: z.array(z.object({ label: text(60), items: z.array(text(60)).min(1).max(10) })).min(1).max(6),
  }),
  programIdeas: z.object({
    ...heading,
    items: z
      .array(
        z.object({
          title: text(80),
          subtitle: text(120),
          programType: text(60),
          durationLabel: text(30),
          keyComponents: z.array(text(80)).min(1).max(6),
          image,
        }),
      )
      .min(1)
      .max(9),
  }),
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
  /** Empty list = section hidden. Real photos with a caption. */
  media: z.object({
    eyebrow: text(60),
    title: text(160),
    items: z.array(z.object({ title: text(120), image })).max(6),
  }),
  capability: z.object({
    eyebrow: text(60),
    title: text(160),
    points: z.array(z.object({ title: text(80), description: text(300) })).min(1).max(9),
  }),
  relatedLinks: z.object({ label: text(60), links: z.array(link).max(8) }),
  faq: z.object({
    eyebrow: text(60),
    title: text(160),
    items: z.array(z.object({ question: text(200), answer: text(1000) })).max(15),
  }),
  finalCta: z.object({
    eyebrow: text(60),
    headline: text(160),
    description: text(400),
    image,
    primaryCta: link,
    secondaryCta: link,
  }),
  form: z.object({ eyebrow: text(60), title: text(160) }),
})

export type MicePageContent = z.infer<typeof micePageContentSchema>

const img = (src: string | undefined, alt: string | undefined, fallbackAlt: string) => ({
  src: src ?? '/images/thuc-te/du-xuan-ket-noi-doanh-nghiep.webp',
  alt: alt ?? fallbackAlt,
})

export const micePageContentSeed: MicePageContent = {
  seo: { title: legacy.seo.title, description: legacy.seo.description, ogImage: legacy.seo.ogImage },
  hero: {
    eyebrow: legacy.hero.eyebrow,
    headline: legacy.hero.headline,
    supportingCopy: legacy.hero.supportingCopy,
    primaryCta: legacy.hero.primaryCta,
    secondaryCta: legacy.hero.secondaryCta,
    image: { src: legacy.hero.image.src, alt: legacy.hero.image.alt },
  },
  definition: {
    eyebrow: 'MICE là gì',
    title: 'MICE: Meetings, Incentives, Conferences, Exhibitions',
    description:
      'MICE là mô hình kết hợp hoạt động doanh nghiệp với du lịch, lưu trú, hội họp, sự kiện, khen thưởng và trải nghiệm tập thể — thay vì tách rời từng phần, cả chương trình được thiết kế và vận hành như một thể thống nhất.',
  },
  objectives: {
    eyebrow: 'Mục tiêu doanh nghiệp',
    title: 'Bắt đầu từ điều doanh nghiệp muốn đạt được',
    description: 'Trước khi chọn loại hình chương trình, Minh Việt bắt đầu từ mục tiêu thực sự của bạn.',
    items: legacy.objectives.map((o) => ({ id: o.id, title: o.title, description: o.description, href: o.relatedHref ?? '' })),
  },
  solutions: {
    eyebrow: 'Bốn nhóm giải pháp',
    title: 'Một khung, bốn hướng triển khai',
    description: 'Phần lớn chương trình thực tế là sự kết hợp của nhiều nhóm dưới đây, không chỉ một nhóm đơn lẻ.',
    items: legacy.solutions.map((s) => ({
      type: s.type,
      termEn: s.termEn,
      displayName: s.displayName,
      objective: s.objective,
      audienceFit: s.audienceFit,
      applications: s.applications,
      typicalComponents: s.typicalComponents,
      ctaLabel: s.ctaLabel,
      image: img(s.coverImage, s.coverImageAlt, s.displayName),
    })),
  },
  benefits: {
    eyebrow: 'Lợi ích',
    title: 'Giá trị MICE mang lại, theo từng khía cạnh',
    description:
      'Không chỉ là một chuyến đi — mỗi chương trình tác động đến con người, kinh doanh, thương hiệu và cách tổ chức vận hành.',
    categories: legacy.benefitCategories.map((c) => ({ id: c.id, title: c.title, items: c.benefits.map((b) => b.label) })),
  },
  process: {
    eyebrow: 'Quy trình',
    title: 'Sáu bước, một đầu mối vận hành',
    description:
      'Mỗi bước đều có đầu ra rõ ràng — không phải một quy trình nội bộ trừu tượng, mà là những gì doanh nghiệp nhận được ở từng giai đoạn.',
    steps: legacy.process.map((p) => ({ title: p.title, description: p.description, outputs: p.outputs })),
  },
  components: {
    eyebrow: 'Cấu phần tùy chỉnh',
    title: 'Mọi hạng mục đều có thể tích hợp trong một chương trình',
    description:
      'Từ di chuyển đến sân khấu, media và điều phối tại chỗ — Minh Việt tổng hợp thành một báo giá duy nhất, một đầu mối duy nhất.',
    groups: legacy.componentGroups.map((g) => ({ label: g.label, items: g.items })),
  },
  programIdeas: {
    eyebrow: 'Ý tưởng chương trình',
    title: 'Vài ý tưởng để hình dung',
    description: 'Các mẫu dưới đây chỉ để gợi ý — không phải bảng giá cố định.',
    items: legacy.programIdeas.map((i) => ({
      title: i.title,
      subtitle: i.subtitle ?? i.objective,
      programType: i.programType,
      durationLabel: i.durationLabel,
      keyComponents: i.keyComponents,
      image: img(i.coverImage, i.coverImageAlt, i.title),
    })),
  },
  caseStudy: {
    eyebrow: 'Chương trình đã tổ chức',
    title: 'Lễ kỷ niệm thành lập công ty trên du thuyền Hạ Long',
    studyTitle: 'Một ngày ở Hạ Long, từ bãi biển đến đêm giao lưu trên boong tàu',
    industry: 'Thương mại, phân phối',
    groupSize: 'Khoảng 60 khách',
    objective: 'Kỷ niệm 16 năm thành lập, ghi nhận nhân viên và gắn kết cả công ty.',
    solution: 'Chụp ảnh đoàn trên bãi biển buổi chiều, lên du thuyền làm lễ kỷ niệm, dùng tiệc tối rồi giao lưu trên boong.',
    components: ['Xe đưa đón', 'Du thuyền Hạ Long', 'Phông sân khấu, bánh kỷ niệm', 'Tiệc tối', 'Âm nhạc giao lưu trên boong'],
    coverImage: { src: '/images/su-kien/le-ky-niem-tren-du-thuyen-ha-long.webp', alt: 'Cả đoàn chụp ảnh trong lễ kỷ niệm trên du thuyền, ngoài cửa sổ là vịnh Hạ Long' },
    gallery: [
      { src: '/images/su-kien/nhom-dong-nghiep-bai-bien-ha-long.webp', alt: 'Nhóm đồng nghiệp tạo dáng trên bãi biển Hạ Long' },
      { src: '/images/su-kien/khach-moi-tiec-toi-tren-du-thuyen.webp', alt: 'Khách vỗ tay trong tiệc tối trên du thuyền' },
      { src: '/images/su-kien/giao-luu-dem-tren-boong-tau.webp', alt: 'Cả đoàn giơ tay giao lưu âm nhạc trên boong tàu buổi đêm' },
    ],
    disclaimer: 'Ảnh thật từ chương trình Minh Việt tổ chức. Tên doanh nghiệp được giữ kín.',
  },
  media: {
    eyebrow: 'Hình ảnh thật',
    title: 'Khoảnh khắc từ những chương trình đã tổ chức',
    items: legacy.mediaItems.map((m) => ({ title: m.title, image: img(m.coverImage, m.coverImageAlt, m.title) })),
  },
  capability: {
    eyebrow: 'Năng lực vận hành',
    title: 'Đủ hệ thống để vận hành, đủ tận tâm để đồng hành',
    points: legacy.capabilityPoints.map((p) => ({ title: p.title, description: p.description })),
  },
  relatedLinks: {
    label: 'Tìm hiểu thêm:',
    links: [
      { label: 'Team Building', href: '/team-building' },
      { label: 'Tour doanh nghiệp', href: '/tour-doanh-nghiep' },
      { label: 'Tour thiết kế riêng', href: '/tour-thiet-ke' },
      { label: 'Khách sạn', href: '/hotels' },
      { label: 'Du thuyền', href: '/cruises' },
      { label: 'Liên hệ', href: '/contact' },
      { label: 'Về Minh Việt', href: '/about' },
    ],
  },
  faq: {
    eyebrow: 'Câu hỏi thường gặp',
    title: 'Những điều doanh nghiệp hay hỏi về MICE',
    items: legacy.faqs.map((f) => ({ question: f.question, answer: f.answer })),
  },
  finalCta: {
    eyebrow: 'Bắt đầu chương trình MICE',
    ...legacy.finalCta,
    image: {
      src: '/images/team-building/doan-cong-hoi-bai-bien.webp',
      alt: 'Đoàn doanh nghiệp chụp ảnh chung trước cổng hơi team building trên bãi biển hàng dừa',
    },
  },
  form: { eyebrow: 'Gửi yêu cầu', title: 'Bắt đầu thiết kế chương trình MICE của bạn' },
}

export const miceSectionLabels: Record<keyof MicePageContent, string> = {
  seo: 'SEO',
  hero: 'Ảnh bìa đầu trang',
  definition: 'MICE là gì (tiêu đề; 4 thẻ lấy từ "Bốn nhóm giải pháp")',
  objectives: 'Mục tiêu doanh nghiệp',
  solutions: 'Bốn nhóm giải pháp',
  benefits: 'Lợi ích',
  process: 'Quy trình',
  components: 'Cấu phần tùy chỉnh',
  programIdeas: 'Ý tưởng chương trình',
  caseStudy: 'Chương trình đã tổ chức (ảnh, quy mô, mô tả)',
  media: 'Cảm xúc chương trình (ảnh/video)',
  capability: 'Năng lực vận hành',
  relatedLinks: 'Dòng "Tìm hiểu thêm"',
  faq: 'Câu hỏi thường gặp',
  finalCta: 'Lời kêu gọi cuối trang',
  form: 'Tiêu đề biểu mẫu',
}
