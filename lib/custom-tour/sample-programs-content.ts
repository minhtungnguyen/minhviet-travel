import { z } from 'zod'

/**
 * Chương trình mẫu tour đoàn = những chương trình Minh Việt Travel đã thực
 * sự tổ chức (owner gửi 17 file ngày 21/12/2026), đưa lên web làm "kho
 * chương trình mẫu" của nhóm Tour đoàn thiết kế riêng.
 *
 * Từng chương trình: Admin → Dịch vụ → "Tour đoàn thiết kế riêng", mỗi chương
 * trình một dòng trong bảng `custom_tour_programs` (migration 0078, owner chọn
 * tách bảng riêng 29/12/2026); đọc qua lib/custom-tour/programs-public.ts. Chữ
 * chung của trang: Nội dung trang → "Chương trình mẫu tour đoàn" (cms_pages slug
 * `chuong-trinh-mau`). `programs` trong khối đó và file seed chỉ còn là bản dự
 * phòng khi chưa đọc được bảng.
 *
 * Quy tắc, không được bỏ:
 * - Giá chỉ nằm ở ô `referencePrice` do người của Minh Việt điền tay (để trống =
 *   "Báo giá theo đoàn"); trong chữ không giá, không giá vé lẻ, không định mức suất ăn.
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

/** Một việc trong ngày. Có `choices` = tới giờ đó đoàn chọn một trong các lựa chọn (cả ngày, nửa ngày hoặc một khung giờ). */
const stepSchema = z.object({
  time: optionalText(40),
  text: text(600),
  choices: z
    .array(z.object({ title: text(120), text: optionalText(600) }))
    .max(4)
    .refine((c) => c.length !== 1, 'Cần ít nhất hai lựa chọn, hoặc xóa hết để thành một dòng thường.')
    .optional(),
})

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
        steps: z.array(stepSchema).min(1).max(20),
      }),
    )
    .min(1)
    .max(15),
  /** Phương án / gói thêm, vd 2 phương án đêm lửa trại. */
  options: z.array(z.object({ title: text(120), items: z.array(text(300)).min(1).max(10) })).max(4),
  includes: z.array(text(300)).max(15),
  excludes: z.array(text(300)).max(12),
  notes: z.array(text(400)).max(10),
  /** Giá tham khảo (đồng/khách), chỉ người điền tay. Trống = web ghi "Báo giá theo đoàn". */
  referencePrice: z.number().int('Nhập số nguyên').min(100_000, 'Giá tính bằng đồng, từ 100.000').max(1_000_000_000, 'Giá quá lớn').nullable().optional(),
  /** Vd "đoàn 40 khách, áp dụng năm 2027". Chỉ hiện khi có giá. */
  referencePriceNote: optionalText(120).optional(),
})

/** Phần lưu trong cột content / draft; địa chỉ, ẩn/hiện và ghim là cột riêng của bảng. */
export const programContentSchema = programSchema.omit({ slug: true, show: true, featured: true })
export type ProgramContent = z.infer<typeof programContentSchema>

export type SampleProgram = z.infer<typeof programSchema>

export const DEFAULT_PROGRAM_TABS = {
  all: 'Tất cả',
  family: 'Nhóm gia đình',
  company: 'Doanh nghiệp',
  both: 'Phù hợp cả gia đình và doanh nghiệp',
  familyOnly: 'Thiết kế riêng cho nhóm gia đình',
  alsoFamily: 'Cũng phù hợp với nhóm gia đình',
  companyOnly: 'Thiết kế riêng cho doanh nghiệp',
  alsoCompany: 'Cũng phù hợp với doanh nghiệp',
}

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
    /** Tab đầu danh sách: phù hợp với ai. */
    tabs: z
      .object({
        all: text(40),
        family: text(40),
        company: text(40),
        both: text(60),
        familyOnly: text(80),
        alsoFamily: text(80),
        companyOnly: text(80),
        alsoCompany: text(80),
      })
      .default(DEFAULT_PROGRAM_TABS),
    allLabel: text(20),
    emptyText: text(200),
    cardCta: text(40),
    /** Hiện trên thẻ và trang chi tiết thay cho giá. */
    priceNote: text(80),
    /** Đứng trước giá tham khảo, khi chương trình có điền giá. */
    priceFromLabel: text(40).default('Tham khảo từ'),
    priceUnit: text(20).default('đ/khách'),
  }),
  detail: z.object({
    highlightsTitle: text(60),
    itineraryTitle: text(60),
    optionsTitle: text(60),
    /** Nhãn cạnh khung giờ có nhiều lựa chọn; {n} = số lựa chọn. */
    choiceBadge: text(60).default('Đoàn chọn 1 trong {n}'),
    choiceLabel: text(30).default('Lựa chọn'),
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

export const SAMPLE_PROGRAMS_ADMIN_PATH = '/admin/tour-doan'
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

/** Ba hành trình chính của chuyên đề, đứng đầu mục "Hành trình gợi ý" ở /kham-pha-hai-phong. */
export const HAI_PHONG_LEAD_SLUGS = ['dong-chay-di-san-van-hien-hai-phong-1-ngay', 'di-san-do-thi-bien-dem-do-son-2n1d', 'ky-quan-di-san-xanh-lan-ha-3n2d']

/**
 * Chương trình đi trong Hải Phòng (vùng "Hải Phòng – Cát Bà"). Ba hành trình
 * chính đứng trước, rồi xen kẽ theo số ngày, để mấy thẻ hiện đầu tiên có đủ
 * chuyến ngắn và chuyến dài.
 */
export const haiPhongPrograms = (c: SampleProgramsContent) => {
  const isLead = (p: SampleProgram) => HAI_PHONG_LEAD_SLUGS.includes(p.slug)
  const local = visiblePrograms(c).filter((p) => p.region === SAMPLE_PROGRAM_REGIONS[0])
  const seen = new Map<number, number>()
  return [...local.filter(isLead), ...local.filter((p) => !isLead(p))]
    .map((p) => {
      const round = seen.get(p.days) ?? 0
      seen.set(p.days, round + 1)
      return { p, round }
    })
    .sort((a, b) => a.round - b.round || a.p.days - b.p.days)
    .map(({ p }) => p)
}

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

// ---------------------------------------------------------------------------
// Phù hợp với ai (tab đầu danh sách)

export type ProgramFit = 'both' | 'family' | 'company' | 'other'

/** "Cơ quan – Hội nhóm" đi cùng doanh nghiệp; chương trình chỉ cho học sinh = 'other' (chỉ ở tab Tất cả). */
export function programFit(audiences: readonly string[]): ProgramFit {
  const family = audiences.includes('Gia đình')
  const company = audiences.includes('Doanh nghiệp') || audiences.includes('Cơ quan – Hội nhóm')
  return family && company ? 'both' : family ? 'family' : company ? 'company' : 'other'
}

export const PROGRAM_TABS = ['all', 'family', 'company', 'both'] as const
export type ProgramTab = (typeof PROGRAM_TABS)[number]

export function inTab(tab: ProgramTab, fit: ProgramFit): boolean {
  if (tab === 'all') return true
  return fit === tab || (tab !== 'both' && fit === 'both')
}

type FitCarrier = Pick<SampleProgram, 'audiences'>
/** Trong tab gia đình / doanh nghiệp: chương trình "chỉ dành cho" đứng trước, rồi tới loại hợp cả hai. */
export function tabGroups<T extends FitCarrier>(tab: ProgramTab, programs: T[], tabs: SampleProgramsContent['listing']['tabs']): { title: string; items: T[] }[] {
  const items = programs.filter((p) => inTab(tab, programFit(p.audiences)))
  if (tab === 'all' || tab === 'both') return items.length ? [{ title: '', items }] : []
  return [
    { title: tab === 'family' ? tabs.familyOnly : tabs.companyOnly, items: items.filter((p) => programFit(p.audiences) === tab) },
    { title: tab === 'family' ? tabs.alsoFamily : tabs.alsoCompany, items: items.filter((p) => programFit(p.audiences) === 'both') },
  ].filter((g) => g.items.length > 0)
}

/** Dòng giá: "Tham khảo từ 2.350.000 đ/khách", hoặc câu báo giá khi chưa điền. */
export function priceLine(program: Pick<SampleProgram, 'referencePrice'>, listing: Pick<SampleProgramsContent['listing'], 'priceNote' | 'priceFromLabel' | 'priceUnit'>): string {
  return program.referencePrice ? `${listing.priceFromLabel} ${program.referencePrice.toLocaleString('vi-VN')} ${listing.priceUnit}` : listing.priceNote
}

export type ProgramCard = Pick<SampleProgram, 'slug' | 'title' | 'route' | 'duration' | 'days' | 'region' | 'audiences' | 'themes' | 'groupSize' | 'image' | 'referencePrice'>
/** Chỉ những ô thẻ cần, để trang danh sách không gửi cả lịch trình xuống trình duyệt. */
export const toProgramCard = ({ slug, title, route, duration, days, region, audiences, themes, groupSize, image, referencePrice }: SampleProgram): ProgramCard => ({
  slug, title, route, duration, days, region, audiences, themes, groupSize, image, referencePrice,
})
