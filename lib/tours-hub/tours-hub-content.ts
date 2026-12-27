import { z } from 'zod'

/**
 * /tours = cổng chọn loại tour (work order 13/12 mục I, owner 20/12/2026).
 * Ba nhóm, không hơn:
 *  1. Tour ghép quốc tế  — lịch khởi hành cố định (dữ liệu thật /admin/tour-ghep)
 *  2. Tour ghép trong nước — lịch khởi hành cố định (dữ liệu thật /admin/tour-ghep)
 *  3. Tour đoàn thiết kế riêng — chỉ có nội dung chương trình, KHÔNG có lịch
 *     cố định (tuỳ thời gian đoàn muốn đi). Hè, biển, lễ đầu năm, hướng
 *     nghiệp, MICE, Team Building… là CHỦ ĐỀ bên trong nhóm 3, không phải nhóm riêng.
 *
 * Mọi chữ và ảnh: Admin → Nội dung trang → "Tour (cổng chọn loại tour)",
 * cms_pages slug `tours`. Lịch khởi hành và số tour lấy từ dữ liệu tour ghép,
 * không gõ tay. Không có migration.
 */
const text = (max = 400) => z.string().trim().min(1).max(max)
const optionalText = (max = 400) => z.string().trim().max(max)
const image = z.object({ src: text(500), alt: text(200) })
const link = z.object({ label: text(60), href: text(300) })

const groupCard = z.object({
  /** Nhãn nhỏ trên ảnh, vd "Có lịch khởi hành cố định". */
  badge: text(60),
  title: text(80),
  description: text(400),
  /** 2–4 ý ngắn "phù hợp khi…". */
  points: z.array(text(120)).min(1).max(4),
  image,
  cta: link,
})

export const toursHubContentSchema = z.object({
  seo: z.object({ title: text(120), description: text(300), ogImage: text(500) }),
  hero: z.object({
    eyebrow: text(80),
    title: text(160),
    description: text(500),
    image,
    primaryCta: link,
    secondaryCta: link,
  }),
  groups: z.object({
    eyebrow: text(60),
    title: text(160),
    description: optionalText(500),
    international: groupCard,
    domestic: groupCard,
    custom: groupCard.extend({
      /** Nút thứ hai của thẻ nhóm 3 (vd tới trang MICE). */
      secondaryCta: link,
    }),
    /** Chữ trước số liệu tự động, vd "{n} tour đang mở bán". */
    tourCountLabel: text(60),
    /** Chữ trước ngày khởi hành gần nhất, vd "Gần nhất". */
    nextDepartureLabel: text(40),
  }),
  topics: z.object({
    eyebrow: text(60),
    title: text(160),
    description: optionalText(500),
    /**
     * Đối tượng trong nhóm Tour đoàn thiết kế riêng, CÙNG thứ tự và tên với
     * menu Tour → "Tour đoàn thiết kế riêng". Để trống đường dẫn = "Sắp có".
     */
    items: z
      .array(
        z.object({
          title: text(60),
          description: text(200),
          image,
          href: optionalText(300),
        }),
      )
      .min(1)
      .max(8),
    comingSoonLabel: text(30),
    /** Hàng nhãn nhỏ dưới thẻ: theo dịp (lễ đầu năm, hè, biển), sự kiện công ty (MICE, Team Building). */
    chipGroups: z
      .array(z.object({ label: text(40), links: z.array(link).min(1).max(8) }))
      .max(3),
  }),
  upcoming: z.object({
    eyebrow: text(60),
    title: text(160),
    description: optionalText(500),
    internationalHeading: text(80),
    domesticHeading: text(80),
    viewAllLabel: text(40),
    /** Số thẻ tour mỗi hàng (lấy tour có ngày khởi hành gần nhất). */
    limit: z.number().int().min(2).max(8),
    emptyText: text(200),
  }),
  compare: z.object({
    eyebrow: text(60),
    title: text(160),
    /** Tên 3 cột, theo thứ tự quốc tế · trong nước · thiết kế riêng. */
    columns: z.array(text(40)).length(3),
    rows: z.array(z.object({ label: text(60), values: z.array(text(160)).length(3) })).min(1).max(8),
  }),
  finalCta: z.object({
    eyebrow: text(60),
    title: text(160),
    description: text(400),
    image,
    primaryCta: link,
    /** Nút thứ hai gọi hotline lấy từ Cài đặt → Công ty. */
    hotlineLabel: text(40),
  }),
})

export type ToursHubContent = z.infer<typeof toursHubContentSchema>

export const toursHubSectionLabels: Record<keyof ToursHubContent, string> = {
  seo: 'SEO',
  hero: 'Ảnh bìa đầu trang',
  groups: 'Ba loại tour (thẻ lớn)',
  topics: 'Chủ đề tour đoàn thiết kế riêng',
  upcoming: 'Lịch khởi hành sắp tới (tour ghép, tự lấy từ dữ liệu)',
  compare: 'Bảng so sánh nhanh 3 loại tour',
  finalCta: 'Kêu gọi cuối trang',
}

export const toursHubContentSeed: ToursHubContent = {
  seo: {
    title: 'Tour du lịch: tour ghép quốc tế, trong nước và tour đoàn | Minh Việt Travel',
    description:
      'Chọn loại tour phù hợp: tour ghép quốc tế và trong nước có lịch khởi hành cố định, hoặc tour đoàn thiết kế riêng theo thời gian của đoàn.',
    ogImage: '/images/thuc-te/doan-nhat-ban-kyoto.webp',
  },
  hero: {
    eyebrow: 'Tour du lịch · Minh Việt Travel',
    title: 'Bạn muốn đi theo lịch có sẵn hay để chúng tôi thiết kế riêng?',
    description:
      'Đi lẻ hoặc vài người: chọn tour ghép có ngày khởi hành cố định. Đi cả đoàn công ty, trường học, gia đình lớn: chọn tour đoàn, lịch trình và ngày đi theo ý đoàn.',
    image: { src: '/images/thuc-te/doan-nhat-ban-kyoto.webp', alt: 'Đoàn khách Minh Việt Travel tại Kyoto, Nhật Bản' },
    primaryCta: { label: 'Xem 3 loại tour', href: '#loai-tour' },
    secondaryCta: { label: 'Nhờ tư vấn chọn tour', href: '/contact' },
  },
  groups: {
    eyebrow: 'Ba loại tour',
    title: 'Chọn đúng loại tour ngay từ đầu',
    description: 'Hai loại đầu có lịch khởi hành cố định. Loại thứ ba không có lịch sẵn: ngày đi do đoàn chọn.',
    international: {
      badge: 'Có lịch khởi hành cố định',
      title: 'Tour ghép quốc tế',
      description: 'Ghép cùng khách lẻ khác theo lịch đã định. Giá trọn gói, xem ngày còn chỗ và đặt giữ chỗ ngay.',
      points: ['Đi 1–2 người hoặc nhóm nhỏ', 'Bay hoặc đường bộ qua cửa khẩu', 'Giá và ngày đi công khai trên web'],
      image: { src: '/images/thuc-te/doan-nhat-ban-osaka.webp', alt: 'Đoàn tour ghép quốc tế tại Osaka' },
      cta: { label: 'Xem lịch tour quốc tế', href: '/tour-ghep-quoc-te' },
    },
    domestic: {
      badge: 'Có lịch khởi hành cố định',
      title: 'Tour ghép trong nước',
      description: 'Khởi hành hằng ngày hoặc hằng tuần tới Sa Pa, Hà Giang, Ninh Bình, Phú Quốc và nhiều điểm khác.',
      points: ['Đi lẻ, đi đôi hoặc gia đình nhỏ', 'Nhiều tour khởi hành hằng ngày', 'Chọn hạng khách sạn theo ngân sách'],
      image: { src: '/images/hero/sapa-terraces.jpg', alt: 'Ruộng bậc thang Sa Pa' },
      cta: { label: 'Xem lịch tour trong nước', href: '/tour-ghep-trong-nuoc' },
    },
    custom: {
      badge: 'Lịch đi theo ý đoàn',
      title: 'Tour đoàn thiết kế riêng',
      description:
        'Chúng tôi gửi chương trình mẫu, rồi chỉnh điểm đến, ngày đi, khách sạn và ngân sách theo đoàn. Chỉ có nội dung chương trình, không có lịch khởi hành sẵn.',
      points: ['Doanh nghiệp, trường học, gia đình, hội nhóm', 'Không có lịch cố định, ngày đi do đoàn chọn', 'Báo giá riêng cho từng đoàn'],
      image: { src: '/images/team-building/flycam-xep-chu-bai-bien.webp', alt: 'Đoàn doanh nghiệp xếp chữ trên bãi biển' },
      cta: { label: 'Chọn loại đoàn', href: '#chu-de-tour-doan' },
      secondaryCta: { label: 'Gửi yêu cầu', href: '/tour-thiet-ke#custom-tour-form' },
    },
    tourCountLabel: 'tour đang mở bán',
    nextDepartureLabel: 'Gần nhất',
  },
  topics: {
    eyebrow: 'Tour đoàn thiết kế riêng',
    title: 'Đoàn của bạn là ai?',
    description: 'Chọn đúng loại đoàn để xem chương trình mẫu. Ngày đi, số ngày và ngân sách đều chỉnh theo đoàn.',
    items: [
      {
        title: 'Tour doanh nghiệp',
        description: 'Du lịch công ty, khen thưởng, khảo sát, kết hợp gala và team building.',
        image: { src: '/images/thuc-te/du-xuan-ket-noi-doanh-nghiep.webp', alt: 'Đoàn doanh nghiệp du xuân, kết nối đầu năm' },
        href: '/tour-doanh-nghiep',
      },
      {
        title: 'Tour học sinh, sinh viên',
        description: 'Trải nghiệm, hướng nghiệp, dã ngoại kỹ năng theo kế hoạch của nhà trường.',
        image: { src: '/images/thuc-te/hop-van-phong.webp', alt: 'Buổi giới thiệu tại văn phòng doanh nghiệp' },
        href: '/tour-hoc-sinh-sinh-vien',
      },
      {
        title: 'Tour gia đình',
        description: 'Một hoặc nhiều gia đình đi chung, nhịp đi vừa sức ông bà và trẻ nhỏ.',
        image: { src: '/images/ho-so-nang-luc/gia-dinh-1.webp', alt: 'Các gia đình chụp ảnh trong chuyến đi' },
        href: '/tour-gia-dinh',
      },
      {
        title: 'Tour thiết kế trọn gói',
        description: 'Hội nhóm, hiệp hội, đoàn khác: gửi yêu cầu, nhận lịch trình riêng.',
        image: { src: '/images/team-building/flycam-vong-tron-bai-bien.webp', alt: 'Đoàn khách trên bãi biển nhìn từ trên cao' },
        href: '/tour-thiet-ke',
      },
    ],
    comingSoonLabel: 'Sắp có chương trình mẫu',
    chipGroups: [
      {
        label: 'Theo dịp',
        links: [
          { label: 'Tour lễ đầu năm', href: '/tour-thiet-ke#custom-tour-form' },
          { label: 'Du lịch hè', href: '/tour-thiet-ke#custom-tour-form' },
          { label: 'Tour biển', href: '/tour-thiet-ke#custom-tour-form' },
        ],
      },
      {
        label: 'Sự kiện công ty',
        links: [
          { label: 'MICE & sự kiện', href: '/mice' },
          { label: 'Team Building', href: '/team-building' },
        ],
      },
    ],
  },
  upcoming: {
    eyebrow: 'Tour ghép',
    title: 'Lịch khởi hành sắp tới',
    description: 'Tự cập nhật từ lịch tour đang mở bán. Ngày đã qua tự ẩn.',
    internationalHeading: 'Tour ghép quốc tế',
    domesticHeading: 'Tour ghép trong nước',
    viewAllLabel: 'Xem tất cả',
    limit: 4,
    emptyText: 'Lịch mới đang được cập nhật. Gọi hotline để hỏi ngày khởi hành gần nhất.',
  },
  compare: {
    eyebrow: 'So sánh nhanh',
    title: 'Ba loại tour khác nhau ở đâu?',
    columns: ['Tour ghép quốc tế', 'Tour ghép trong nước', 'Tour đoàn thiết kế riêng'],
    rows: [
      { label: 'Ngày khởi hành', values: ['Cố định, xem trên web', 'Cố định, nhiều tour đi hằng ngày', 'Do đoàn chọn'] },
      { label: 'Đi cùng ai', values: ['Ghép với khách khác', 'Ghép với khách khác', 'Chỉ người trong đoàn'] },
      { label: 'Lịch trình', values: ['Theo chương trình có sẵn', 'Theo chương trình có sẵn', 'Chỉnh theo yêu cầu'] },
      { label: 'Giá', values: ['Công khai theo ngày đi', 'Công khai theo hạng khách sạn', 'Báo giá riêng cho đoàn'] },
      { label: 'Cách đặt', values: ['Chọn ngày, giữ chỗ', 'Chọn ngày, giữ chỗ', 'Gửi yêu cầu, nhận chương trình'] },
    ],
  },
  finalCta: {
    eyebrow: 'Chưa chắc chọn loại nào?',
    title: 'Kể cho chúng tôi số người và thời gian muốn đi',
    description: 'Chuyên viên sẽ gợi ý tour ghép có sẵn hoặc gửi chương trình riêng cho đoàn, miễn phí tư vấn.',
    image: { src: '/images/thuc-te/doan-trung-quoc-1.webp', alt: 'Đoàn khách Minh Việt Travel' },
    primaryCta: { label: 'Gửi yêu cầu tư vấn', href: '/contact' },
    hotlineLabel: 'Gọi hotline',
  },
}
