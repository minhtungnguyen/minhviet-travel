import { z } from 'zod'
import { SERVICE_VIDEOS_LABEL, serviceVideosSchema } from '@/lib/content/service-videos'

/**
 * Pages for one kind of customer (brief mục 16): Tour doanh nghiệp,
 * Tour gia đình and Team Building. Each is its own page with its own
 * content, edited in Admin → Nội dung trang; all three share this shape so
 * the editor and the page template are the same.
 *
 * Rules from the brief and the project, do not undo:
 * - No public prices and no made-up figures. Group sizes only in the
 *   approved form ("20 – 300 khách"); no "N năm", no counts of tours run.
 * - Sample programs are marked as such (`notice`) until Minh Việt confirms.
 * - Only photos Minh Việt owns (its own groups) or already uses on the site.
 */

const text = (max = 400) => z.string().trim().min(1).max(max)
const image = z.object({ src: text(500), alt: text(200) })
const link = z.object({ label: text(60), href: text(300) })
const slug = z.string().regex(/^[a-z0-9-]+$/, 'Chỉ dùng chữ thường không dấu, số và dấu gạch ngang')

/** Icons an editor can pick for a "need" card. */
export const AUDIENCE_ICONS = [
  'briefcase',
  'users',
  'plane',
  'award',
  'handshake',
  'flag',
  'shield',
  'baby',
  'heart',
  'hotel',
  'calendar',
  'camera',
  'target',
  'trophy',
  'sparkles',
  'sun',
  'map',
  'utensils',
] as const

export const audiencePageSchema = z.object({
  seo: z.object({ title: text(120), description: text(300) }),
  hero: z.object({
    eyebrow: text(60),
    title: text(120),
    /** Second line of the headline, in the page's accent colour. Empty = none. */
    accent: z.string().trim().max(120),
    description: text(600),
    /** 1 large photo + up to 2 smaller ones. */
    images: z.array(image).min(1).max(3),
    primaryCta: link,
    secondaryCta: link,
    /** Short facts under the buttons. Only confirmed facts. */
    chips: z.array(text(60)).max(4),
  }),
  /** Yellow note above the sample programs: "nội dung mẫu, chờ xác nhận". Turn off once confirmed. */
  notice: z.object({ show: z.boolean(), text: text(300) }),
  needs: z.object({
    eyebrow: text(60),
    title: text(160),
    description: text(400),
    items: z
      .array(z.object({ icon: z.enum(AUDIENCE_ICONS), title: text(80), description: text(300) }))
      .min(1)
      .max(8),
  }),
  programs: z.object({
    eyebrow: text(60),
    title: text(160),
    description: text(400),
    /** Shown instead of a price. */
    priceNote: text(200),
    items: z
      .array(
        z.object({
          id: slug,
          /** Small tag on the photo, e.g. "Chương trình mẫu". */
          tag: z.string().trim().max(40),
          title: text(100),
          duration: text(40),
          groupSize: text(60),
          description: text(400),
          image,
          highlights: z.array(text(100)).max(5),
          cta: link,
        }),
      )
      .min(1)
      .max(6),
  }),
  gallery: z.object({
    eyebrow: text(60),
    title: text(160),
    description: z.string().trim().max(400),
    /** Empty list = section hidden. Up to 24 so Admin can keep adding real photos. */
    images: z.array(image).max(24),
  }),
  videos: serviceVideosSchema,
  process: z.object({
    eyebrow: text(60),
    title: text(160),
    steps: z.array(z.object({ title: text(80), description: text(300) })).min(1).max(6),
  }),
  related: z.object({
    eyebrow: text(60),
    title: text(160),
    items: z.array(z.object({ title: text(80), description: text(200), image, link })).max(4),
  }),
  faq: z.object({
    eyebrow: text(60),
    title: text(160),
    items: z.array(z.object({ question: text(200), answer: text(800) })).max(10),
  }),
  consult: z.object({
    eyebrow: text(60),
    title: text(160),
    description: text(400),
    /** Which tab of the form opens first. */
    defaultTab: z.enum(['organization', 'individual']),
    /** "Nhu cầu quan tâm" choices; the first one is preselected. */
    serviceOptions: z.array(z.object({ value: slug, label: text(80) })).min(1).max(12),
  }),
})

export type AudiencePageContent = z.infer<typeof audiencePageSchema>

export const audienceSectionLabels: Record<keyof AudiencePageContent, string> = {
  seo: 'SEO',
  hero: 'Đầu trang (tiêu đề, ảnh, nút)',
  notice: 'Ghi chú "nội dung mẫu" (tắt khi đã xác nhận)',
  needs: 'Nhu cầu khách hàng',
  programs: 'Chương trình mẫu',
  gallery: 'Ảnh đoàn thực tế',
  videos: SERVICE_VIDEOS_LABEL,
  process: 'Quy trình',
  related: 'Liên kết sang dịch vụ liên quan',
  faq: 'Hỏi đáp',
  consult: 'Biểu mẫu tư vấn cuối trang',
}
