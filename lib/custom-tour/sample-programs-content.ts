import { z } from 'zod'

/**
 * Chương trình mẫu tour đoàn = những chương trình Minh Việt Travel đã thực
 * sự tổ chức (owner gửi 17 file ngày 21/12/2026), đưa lên web làm "kho
 * chương trình mẫu" của nhóm Tour đoàn thiết kế riêng.
 *
 * Từng chương trình: Admin → Dịch vụ → "Tour đoàn thiết kế riêng". Chữ chung của
 * trang: Nội dung trang → "Chương trình mẫu tour đoàn" (cms_pages slug `chuong-trinh-mau`). Owner chọn lưu trong Nội dung trang,
 * không tạo bảng mới (21/12): không có migration. Khung dữ liệu mỗi chương
 * trình được giữ gọn để sau này chuyển sang bảng riêng (Nhập AI) mà không
 * đổi giao diện.
 *
 * Quy tắc, không được bỏ:
 * - KHÔNG giá (tour đoàn = báo giá theo đoàn), không giá vé lẻ, không định mức suất ăn.
 * - KHÔNG tên khách hàng, ngày đi cụ thể, số hiệu chuyến bay, tên khách sạn/
 *   nhà hàng/homestay đối tác. Điểm tham quan công cộng thì được nêu tên.
 * - Không dùng chữ "cao cấp", "hàng đầu".
 * - Chưa có ảnh: để trống `src`, trang tự hiện khung màu theo vùng.
 */
const text = (max = 400) => z.string().trim().min(1).max(max)
const optionalText = (max = 400) => z.string().trim().max(max)
const image = z.object({ src: text(500), alt: text(200) })
/** Ảnh có thể để trống src khi chưa có ảnh thật. */
const optionalImage = z.object({ src: optionalText(500), alt: text(200) })
const link = z.object({ label: text(60), href: text(300) })
const slug = z.string().regex(/^[a-z0-9-]+$/, 'Chỉ dùng chữ thường không dấu, số và dấu gạch ngang')

export const SAMPLE_PROGRAM_REGIONS = ['Hải Phòng – Cát Bà', 'Miền Bắc', 'Miền Trung', 'Tây Nguyên', 'Miền Nam', 'Liên tuyến'] as const
export const SAMPLE_PROGRAM_AUDIENCES = ['Doanh nghiệp', 'Cơ quan – Hội nhóm', 'Gia đình', 'Học sinh – Sinh viên'] as const

export const programSchema = z.object({
  /** Địa chỉ trang: /tour-thiet-ke/chuong-trinh-mau/<slug>. */
  slug,
  /** Bỏ chọn = ẩn khỏi web (vẫn giữ nội dung). */
  show: z.boolean(),
  /** Chọn = hiện ở mục "Mẫu hành trình" trang Tour thiết kế trọn gói (tối đa 6, theo thứ tự). */
  featured: z.boolean(),
  title: text(120),
  /** Dòng phụ dưới tên, vd "Hành trình gắn kết đội ngũ – nghỉ dưỡng biển đảo". */
  subtitle: optionalText(200),
  /** Tuyến điểm, vd "Hải Phòng – Cát Bà – Vịnh Lan Hạ". */
  route: text(200),
  /** Chữ hiện ra, vd "2 ngày 1 đêm". */
  duration: text(40),
  /** Số ngày, dùng cho bộ lọc. */
  days: z.number().int().min(1).max(30),
  region: z.enum(SAMPLE_PROGRAM_REGIONS),
  audiences: z.array(z.enum(SAMPLE_PROGRAM_AUDIENCES)).min(1).max(4),
  /** Nhãn chủ đề ngắn, vd "Team Building", "Gala Dinner", "Biển đảo". */
  themes: z.array(text(30)).max(6),
  departFrom: text(120),
  transport: text(200),
  stay: text(200),
  groupSize: optionalText(120),
  summary: text(700),
  image: optionalImage,
  /** Ảnh thêm trong trang chi tiết. */
  gallery: z.array(image).max(12),
  highlights: z.array(z.object({ title: text(100), text: text(400) })).max(6),
  itinerary: z
    .array(
      z.object({
        title: text(160),
        /** Vd "Ăn trưa, tối". Để trống nếu không có bữa. */
        meals: optionalText(60),
        steps: z.array(z.object({ time: optionalText(40), text: text(600) })).min(1).max(20),
      }),
    )
    .min(1)
    .max(15),
  /** Phương án / gói thêm, vd 2 phương án đêm lửa trại. */
  options: z.array(z.object({ title: text(120), items: z.array(text(300)).min(1).max(10) })).max(4),
  includes: z.array(text(300)).max(15),
  excludes: z.array(text(300)).max(12),
  notes: z.array(text(400)).max(10),
})

export type SampleProgram = z.infer<typeof programSchema>

export const sampleProgramsContentSchema = z.object({
  seo: z.object({ title: text(120), description: text(300), ogImage: text(500) }),
  hero: z.object({
    eyebrow: text(60),
    title: text(160),
    description: text(500),
    image,
    primaryCta: link,
    secondaryCta: link,
  }),
  listing: z.object({
    regionLabel: text(30),
    daysLabel: text(30),
    audienceLabel: text(30),
    allLabel: text(20),
    emptyText: text(200),
    cardCta: text(40),
    /** Hiện trên thẻ và trang chi tiết thay cho giá. */
    priceNote: text(80),
  }),
  detail: z.object({
    highlightsTitle: text(60),
    itineraryTitle: text(60),
    optionsTitle: text(60),
    includesTitle: text(60),
    excludesTitle: text(60),
    notesTitle: text(60),
    /** Ô bên phải trang chi tiết. */
    asideTitle: text(80),
    asideText: text(400),
    asideCta: text(60),
    /** Dòng nhỏ dưới lịch trình: chương trình mẫu, điều chỉnh theo đoàn. */
    disclaimer: text(300),
    relatedTitle: text(80),
  }),
  form: z.object({
    eyebrow: text(60),
    title: text(160),
    description: optionalText(300),
    defaultOption: z.object({ value: slug, label: text(80) }),
  }),
  /** Cách chọn các thẻ "Mẫu hành trình" ở trang Tour thiết kế trọn gói. */
  showcase: z
    .object({
      mode: z.enum(['pinned', 'random']),
      count: z.number().int().min(3).max(6),
    })
    .default({ mode: 'random', count: 6 }),
  programs: z.array(programSchema).min(1).max(60),
})

export type SampleProgramsContent = z.infer<typeof sampleProgramsContentSchema>

export const SAMPLE_PROGRAMS_PATH = '/tour-thiet-ke/chuong-trinh-mau'
export const sampleProgramPath = (slug: string) => `${SAMPLE_PROGRAMS_PATH}/${slug}`

export const sampleProgramsSectionLabels: Record<keyof SampleProgramsContent, string> = {
  seo: 'SEO trang danh sách',
  hero: 'Đầu trang danh sách',
  listing: 'Chữ trên bộ lọc và thẻ',
  detail: 'Chữ trên trang chi tiết',
  form: 'Biểu mẫu tư vấn',
  showcase: 'Mẫu hành trình ở trang Tour thiết kế (mode: "pinned" = theo mục Ghim, "random" = ngẫu nhiên đổi mỗi 10 phút; count = số thẻ 3–6)',
  programs: 'Các chương trình mẫu (bỏ "Hiện trên web" để ẩn, chọn "Ghim" để đưa lên trang Tour thiết kế trọn gói)',
}

/** Chương trình đang hiện trên web, theo thứ tự trong Admin. */
export const visiblePrograms = (c: SampleProgramsContent) => c.programs.filter((p) => p.show)

/** Tối đa `limit` chương trình được ghim, theo thứ tự trong Admin. */
export const featuredPrograms = (c: SampleProgramsContent, limit = 6) => visiblePrograms(c).filter((p) => p.featured).slice(0, limit)

/** Số mili giây giữa hai lần đổi bộ chương trình ngẫu nhiên. */
export const SHOWCASE_ROTATION_MS = 10 * 60 * 1000

const mulberry32 = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/**
 * Các chương trình hiện ở "Mẫu hành trình": chế độ "pinned" lấy theo mục Ghim,
 * chế độ "random" chọn ngẫu nhiên trong các chương trình đang hiện và có ảnh bìa.
 * Hạt giống đổi mỗi 10 phút nên cùng một thời điểm ai xem cũng thấy cùng bộ.
 */
export const showcasePrograms = (c: SampleProgramsContent, now: number = Date.now()) => {
  const { mode, count } = c.showcase
  if (mode === 'pinned') return featuredPrograms(c, count)
  const pool = visiblePrograms(c).filter((p) => p.image.src)
  const rand = mulberry32(Math.floor(now / SHOWCASE_ROTATION_MS))
  const shuffled = [...pool]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
  }
  return shuffled.slice(0, count)
}

export const DAY_BUCKETS = [
  { key: '1', label: '1 ngày', test: (d: number) => d === 1 },
  { key: '2-3', label: '2–3 ngày', test: (d: number) => d >= 2 && d <= 3 },
  { key: '4+', label: 'Từ 4 ngày', test: (d: number) => d >= 4 },
] as const
