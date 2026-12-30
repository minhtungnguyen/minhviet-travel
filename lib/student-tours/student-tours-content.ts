import { z } from 'zod'
import { SERVICE_VIDEOS_LABEL, serviceVideosSchema } from '@/lib/content/service-videos'

/**
 * /tour-hoc-sinh-sinh-vien — chuyên đề "Học qua trải nghiệm" (owner 21/12/2026).
 *
 * Trang dựng như một bản đồ lớn lên: 4 chặng cấp học (tiểu học → THCS →
 * THPT → cao đẳng, đại học) × 5 mạch nội dung (di sản, thiên nhiên, kỹ năng,
 * STEM - AI, hướng nghiệp). Mạch hướng nghiệp và STEM đậm dần khi học sinh
 * lớn lên, bám khung Hoạt động trải nghiệm / Hoạt động trải nghiệm, hướng
 * nghiệp của Chương trình GDPT 2018.
 *
 * Chữ và ảnh của trang: Admin → Nội dung trang → "Tour học sinh, sinh viên",
 * cms_pages slug `tour-hoc-sinh-sinh-vien`. Từng chương trình mẫu: Admin →
 * Tour học sinh, sinh viên, bảng student_tour_programs (migration 0080); mỗi
 * chương trình có trang riêng /tour-hoc-sinh-sinh-vien/<slug>.
 *
 * Quy tắc nội dung (brief chuyên đề + owner):
 *  - Không hiện giá (owner 21/12): "Báo giá theo đoàn".
 *  - Không tên trường, tên lớp, ngày đi cụ thể của đoàn thật.
 *  - Không câu chưa có căn cứ ("an toàn tuyệt đối", "100%…", số tiền bảo
 *    hiểm, tên đơn vị tiếp đón chưa xác nhận).
 *  - Ảnh minh họa (poster AI) phải gắn nhãn "Ảnh minh họa".
 */
const text = (max = 400) => z.string().trim().min(1).max(max)
const optionalText = (max = 400) => z.string().trim().max(max)
const slug = z
  .string()
  .trim()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Chỉ dùng chữ thường không dấu, số và dấu gạch ngang')
  .max(80)
/**
 * credit: ghi nguồn khi ảnh lấy từ kho ảnh giấy phép mở (vd Wikimedia Commons,
 * CC BY/BY-SA bắt buộc ghi tác giả + giấy phép). Ảnh của Minh Việt để trống.
 */
const credit = optionalText(200).optional()
const image = z.object({ src: text(500), alt: text(200), credit })
const link = z.object({ label: text(60), href: text(300) })

const formOption = z.object({ value: slug, label: text(80) })

/** Chữ và lựa chọn của biểu mẫu nhà trường (Admin sửa được). */
export const studentConsultFormSchema = z.object({
  roleLabel: text(80),
  roleOptions: z.array(formOption).min(1).max(6),
  nameLabel: text(60),
  schoolLabel: text(60),
  schoolPlaceholder: optionalText(120),
  phoneLabel: text(60),
  emailLabel: text(60),
  levelLabel: text(60),
  levelOptions: z.array(formOption).min(1).max(8),
  studentsLabel: text(60),
  studentsPlaceholder: optionalText(80),
  programLabel: text(60),
  timeLabel: text(60),
  timePlaceholder: optionalText(120),
  placeLabel: text(60),
  placePlaceholder: optionalText(120),
  messageLabel: text(60),
  messagePlaceholder: optionalText(200),
  submitLabel: text(40),
  privacyNote: optionalText(300),
  successTitle: text(80),
  nextSteps: optionalText(400),
})
export type StudentConsultForm = z.infer<typeof studentConsultFormSchema>

export const DEFAULT_STUDENT_CONSULT_FORM: StudentConsultForm = {
  roleLabel: 'Thầy/Cô hoặc Quý phụ huynh là',
  roleOptions: [
    { value: 'nha-truong', label: 'Nhà trường, Ban giám hiệu' },
    { value: 'giao-vien', label: 'Giáo viên, GVCN' },
    { value: 'phu-huynh', label: 'Ban đại diện cha mẹ học sinh' },
  ],
  nameLabel: 'Họ và tên',
  schoolLabel: 'Tên trường',
  schoolPlaceholder: 'Ví dụ: Trường THCS …',
  phoneLabel: 'Số điện thoại',
  emailLabel: 'Email',
  levelLabel: 'Cấp học',
  levelOptions: [
    { value: 'tieu-hoc', label: 'Tiểu học' },
    { value: 'thcs', label: 'THCS' },
    { value: 'thpt', label: 'THPT' },
    { value: 'cao-dang-dai-hoc', label: 'Cao đẳng, đại học' },
  ],
  studentsLabel: 'Số học sinh dự kiến',
  studentsPlaceholder: 'Ví dụ: 120',
  programLabel: 'Loại chương trình',
  timeLabel: 'Thời gian dự kiến',
  timePlaceholder: 'Ví dụ: cuối tháng 3, học kỳ II',
  placeLabel: 'Điểm muốn đến (nếu có)',
  placePlaceholder: 'Ví dụ: Ninh Bình, Hà Nội…',
  messageLabel: 'Mong muốn thêm',
  messagePlaceholder: 'Khối lớp, chủ đề bài học, số giáo viên đi kèm, yêu cầu riêng…',
  submitLabel: 'Gửi yêu cầu tư vấn',
  privacyNote: 'Thông tin chỉ dùng để tư vấn chương trình cho nhà trường, không chia sẻ cho bên khác.',
  successTitle: 'Đã nhận yêu cầu của nhà trường',
  nextSteps: 'Minh Việt Travel sẽ gọi lại trong giờ làm việc để trao đổi mục tiêu bài học, rồi gửi đề xuất chương trình và báo giá theo đoàn.',
}

/** Năm mạch nội dung; màu cố định trong giao diện để thẻ, bản đồ, nhãn khớp nhau. */
export const STUDENT_TONES = ['heritage', 'nature', 'skills', 'stem', 'career'] as const
export type StudentTone = (typeof STUDENT_TONES)[number]
const tone = z.enum(STUDENT_TONES)
/** Tên mạch trong Admin; tên trên web nằm ở mục "Bản đồ hành trình lớn lên". */
export const STUDENT_TONE_NAMES: Record<StudentTone, string> = { heritage: 'Di sản, lịch sử', nature: 'Thiên nhiên, nông nghiệp', skills: 'Kỹ năng, đồng đội', stem: 'STEM, công nghệ, AI', career: 'Hướng nghiệp' }
export const COVER_KIND_NAMES = { real: 'Ảnh đoàn thật', illustration: 'Ảnh minh họa', none: 'Chưa có ảnh (thẻ nền màu)' } as const

/** Bộ màu và biểu tượng trang trí của từng chặng. */
export const LEVEL_THEMES = ['sun', 'leaf', 'sky', 'violet'] as const
export type LevelTheme = (typeof LEVEL_THEMES)[number]

const scheduleItem = z.object({ time: text(30), title: text(120), description: optionalText(400) })

export const studentProgramSchema = z.object({
  /** Đường dẫn trang riêng: /tour-hoc-sinh-sinh-vien/<slug>. */
  slug,
  /** Mã chặng (khớp `levels.items[].id`). */
  level: slug,
  title: text(120),
  /** Dòng phụ dưới tiêu đề, vd "Lịch sử & mật thư". */
  subtitle: optionalText(120),
  /** Lớp phù hợp, vd "Lớp 6 – 9". */
  grades: text(60),
  duration: text(30),
  /** Nơi đi, vd "Hải Phòng – Đông Anh – Sóc Sơn". */
  route: optionalText(160),
  /** Ảnh bìa; để trống đường dẫn khi coverKind = none. */
  cover: z.object({ src: optionalText(500), alt: text(200), credit }),
  /** real = ảnh đoàn thật; illustration = ảnh minh họa (poster AI); none = chưa có ảnh (thẻ nền màu). */
  coverKind: z.enum(['real', 'illustration', 'none']),
  /** Mạch chính (màu viền thẻ) và các nhãn mạch. */
  tone,
  tags: z.array(z.object({ label: text(30), tone })).min(1).max(4),
  summary: text(600),
  highlights: z.array(text(160)).max(8),
  goals: z.array(text(200)).max(8),
  schedule: z.array(scheduleItem).max(24),
  services: z.array(text(120)).max(12),
  /** Ảnh phụ trên trang chi tiết. */
  gallery: z.array(image).max(8),
  /** Tờ giới thiệu để nhà trường tải về (ảnh poster hoặc PDF). Để trống = ẩn nút. */
  posterUrl: optionalText(500),
  /** Hiện thành thẻ ảnh lớn ở chặng; tắt = chỉ hiện trong dòng "chương trình khác". */
  featured: z.boolean(),
  /** Tắt = ẩn khỏi trang và trang riêng trả 404. */
  published: z.boolean(),
})
export type StudentProgram = z.infer<typeof studentProgramSchema>

const COVER_NEEDED = 'Chọn ảnh bìa hoặc đặt loại ảnh "chưa có ảnh"'
const needsCover = (p: Pick<StudentProgram, 'cover' | 'coverKind'>) => p.coverKind !== 'none' && !p.cover.src
const checkCover = (p: Pick<StudentProgram, 'cover' | 'coverKind'>, ctx: z.RefinementCtx) => {
  if (needsCover(p)) ctx.addIssue({ code: 'custom', path: ['cover', 'src'], message: COVER_NEEDED })
}
/** Một chương trình như biểu mẫu trong Admin gửi lên. */
export const studentProgramFormSchema = studentProgramSchema.superRefine(checkCover)
/** Phần lưu trong bảng student_tour_programs: đường dẫn, ghim và bật/tắt có cột riêng. */
export const studentProgramContentSchema = studentProgramSchema.omit({ slug: true, featured: true, published: true }).superRefine(checkCover)
export type StudentProgramContent = z.infer<typeof studentProgramContentSchema>

export const studentToursContentSchema = z
  .object({
    seo: z.object({ title: text(120), description: text(300), ogImage: text(500) }),
    hero: z.object({
      eyebrow: text(80),
      title: text(80),
      titleAccent: text(120),
      description: text(500),
      primaryCta: link,
      secondaryCta: link,
      stats: z.array(z.object({ value: text(12), label: text(40) })).max(4),
      /** 1–6 ảnh khảm bên phải. */
      images: z.array(image).min(1).max(6),
      /** Nhãn nổi trên ảnh (tối đa 3). */
      floatingLabels: z.array(text(40)).max(3),
      photoNote: optionalText(200),
    }),
    journey: z.object({
      eyebrow: text(60),
      title: text(120),
      titleAccent: optionalText(120),
      description: text(500),
      /**
       * Các mạch nội dung. `intensity` = độ đậm 0–100 cho từng chặng, theo
       * thứ tự chặng ở mục "Các chặng cấp học" (thiếu số thì coi là 0).
       */
      lines: z
        .array(z.object({ tone, name: text(40), intensity: z.array(z.number().int().min(0).max(100)).min(2).max(6) }))
        .min(1)
        .max(5),
      legend: optionalText(300),
    }),
    levels: z.object({
      items: z
        .array(
          z.object({
            /** Mã chặng, cũng là neo #id trên trang. */
            id: slug,
            theme: z.enum(LEVEL_THEMES),
            icon: text(8),
            name: text(40),
            ages: text(30),
            verb: text(40),
            badge: text(60),
            title: text(80),
            titleAccent: optionalText(80),
            description: text(400),
            /** Chặng chưa có chương trình: hiện các ô "sắp ra mắt". */
            comingSoon: z.array(z.object({ icon: text(8), label: text(60) })).max(6),
            enabled: z.boolean(),
          }),
        )
        .min(1)
        .max(6),
      moreLabel: text(60),
      detailLabel: text(40),
      realPhotoLabel: text(30),
      illustrationLabel: text(30),
      noPhotoLabel: text(30),
    }),
    programs: z.object({
      items: z
        .array(studentProgramSchema)
        .max(60)
        .superRefine((items, ctx) => {
          const seen = new Set<string>()
          items.forEach((p, i) => {
            if (needsCover(p)) ctx.addIssue({ code: 'custom', path: [i, 'cover', 'src'], message: COVER_NEEDED })
            if (seen.has(p.slug)) ctx.addIssue({ code: 'custom', path: [i, 'slug'], message: 'Trùng đường dẫn' })
            seen.add(p.slug)
          })
        }),
    }),
    stem: z.object({
      eyebrow: text(60),
      title: text(80),
      titleAccent: optionalText(80),
      description: text(400),
      items: z
        .array(z.object({ icon: text(8), title: text(60), description: text(200), status: z.enum(['done', 'sample', 'pending']) }))
        .max(8),
      statusLabels: z.object({ done: text(30), sample: text(30), pending: text(40) }),
    }),
    day: z.object({
      eyebrow: text(60),
      title: text(120),
      description: optionalText(300),
      steps: z.array(z.object({ time: text(20), icon: text(8), title: text(60), description: text(200) })).max(8),
    }),
    benefits: z.object({
      eyebrow: text(60),
      title: text(80),
      titleAccent: optionalText(80),
      items: z.array(z.object({ icon: text(8), title: text(60), description: text(240) })).max(6),
    }),
    safety: z.object({
      eyebrow: text(60),
      title: text(80),
      titleAccent: optionalText(80),
      description: optionalText(300),
      layers: z.array(z.object({ icon: text(8), title: text(60), points: z.array(text(160)).min(1).max(6) })).max(4),
      pledge: z.object({
        enabled: z.boolean(),
        /**
         * Tắt = khối chỉ có chữ. Cần công tắc riêng vì nội dung CMS được ghép
         * lên nội dung mẫu: gỡ ảnh thì ảnh mẫu lại hiện ra.
         */
        showPhoto: z.boolean(),
        photo: image,
        eyebrow: optionalText(60),
        quote: optionalText(600),
        name: optionalText(80),
        role: optionalText(80),
      }),
    }),
    gallery: z.object({
      eyebrow: text(60),
      title: text(120),
      description: optionalText(300),
      images: z.array(image).max(16),
    }),
    videos: serviceVideosSchema,
    legal: z.object({
      enabled: z.boolean(),
      title: text(80),
      items: z.array(z.object({ label: text(60), value: text(160) })).max(6),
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
      /** Giữ để nội dung cũ đã lưu vẫn hợp lệ; biểu mẫu nhà trường không còn tab. */
      defaultTab: z.enum(['organization', 'individual']).optional(),
      serviceOptions: z.array(z.object({ value: slug, label: text(80) })).min(1).max(12),
      /**
       * Biểu mẫu riêng cho nhà trường, giáo viên, Ban đại diện cha mẹ học sinh
       * (owner 22/12). Một biểu mẫu, không tab doanh nghiệp/gia đình.
       */
      form: studentConsultFormSchema.default(DEFAULT_STUDENT_CONSULT_FORM),
    }),
    /** Bật/tắt biểu tượng trang trí từng phần. */
    decor: z.object({
      hero: z.boolean(),
      journey: z.boolean(),
      levels: z.boolean(),
      stem: z.boolean(),
      day: z.boolean(),
      benefits: z.boolean(),
      safety: z.boolean(),
      consult: z.boolean(),
    }),
  })

export type StudentToursContent = z.infer<typeof studentToursContentSchema>

export const studentToursSectionLabels: Record<keyof StudentToursContent, string> = {
  seo: 'SEO',
  hero: 'Đầu trang (tiêu đề, ảnh khảm, nút, con số)',
  journey: 'Bản đồ hành trình lớn lên',
  levels: 'Các chặng cấp học',
  programs: 'Chương trình mẫu (ảnh bìa, lịch trình, tờ giới thiệu)',
  stem: 'Dải STEM · Công nghệ · AI',
  day: 'Một ngày trải nghiệm',
  benefits: 'Nhà trường nhận được gì',
  safety: 'An tâm 3 lớp + cam kết',
  gallery: 'Ảnh đoàn thực tế',
  videos: SERVICE_VIDEOS_LABEL,
  legal: 'Năng lực pháp lý',
  faq: 'Hỏi đáp',
  consult: 'Biểu mẫu tư vấn cuối trang',
  decor: 'Biểu tượng trang trí (bật/tắt)',
}

export const STUDENT_TOURS_PATH = '/tour-hoc-sinh-sinh-vien'
export const STUDENT_PROGRAMS_ADMIN_PATH = '/admin/tour-hoc-sinh'
export const studentProgramPath = (slugValue: string) => `${STUDENT_TOURS_PATH}/${slugValue}`

/** Chương trình đang hiện, theo chặng (giữ thứ tự trong CMS). */
export function programsByLevel(c: StudentToursContent) {
  const live = c.programs.items.filter((p) => p.published)
  return c.levels.items
    .filter((l) => l.enabled)
    .map((level) => {
      const all = live.filter((p) => p.level === level.id)
      return { level, featured: all.filter((p) => p.featured), more: all.filter((p) => !p.featured), total: all.length }
    })
}

export function publishedProgramCount(c: StudentToursContent) {
  const levelIds = new Set(c.levels.items.filter((l) => l.enabled).map((l) => l.id))
  return c.programs.items.filter((p) => p.published && levelIds.has(p.level)).length
}
