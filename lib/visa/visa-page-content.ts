import { z } from 'zod'
import {
  aseanVisaFree,
  commonVisaDocuments,
  visaCountries,
  visaRegions,
  visaServiceScope,
  visaServiceSeo,
  visaSteps,
} from '@/lib/visa/visa-service-content'

/**
 * Everything written on /visa, as one validated document.
 *
 * Each top-level key is one page section; when the Admin page editor
 * lands (cms_pages slug `visa`, one cms_sections row per key) the
 * published slice replaces the seed for that key and an invalid slice
 * falls back to the seed. Images are `{ src, alt }` fields so the Media
 * Library picker can fill them. Icons, colours and layout stay in code.
 *
 * Kept out of here on purpose: the country catalogue (its own table,
 * Admin → Danh mục visa) and Hỏi đáp (Admin → Hỏi đáp).
 */

const text = (max = 400) => z.string().trim().min(1).max(max)
const image = z.object({ src: text(500), alt: text(200) })
const link = z.object({ label: text(80), href: text(300) })
const card = z.object({ title: text(120), text: text(400) })

/** Header colours for a featured country without a photo (classes live in the component). */
export const VISA_POSTCARD_TINTS = ['cam', 'ngoc', 'tim'] as const
export type VisaPostcardTint = (typeof VISA_POSTCARD_TINTS)[number]

const featuredCountry = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: text(80),
  visaType: text(160),
  region: z.enum(['asia', 'europe', 'americas-oceania']),
  howToApply: text(600),
  keyFacts: z.array(text(300)).max(10),
  documents: z.array(text(400)).max(30),
  sources: z.array(z.object({ label: text(200), url: z.string().url(), readOn: z.string().optional() })).max(10),
  image: image.optional(),
  tint: z.enum(VISA_POSTCARD_TINTS).optional(),
  confirm: z.boolean().optional(),
})

export const visaPageContentSchema = z.object({
  seo: z.object({ title: text(120), description: text(320), ogImage: text(500) }),
  hero: z.object({
    eyebrow: text(120),
    title: text(120),
    titleHighlight: text(120),
    description: text(600),
    primaryCta: text(60),
    /** Three photos: the tall one first, then two squares. */
    photos: z.array(image.extend({ label: text(40) })).length(3),
    badgeTop: z.object({ caption: text(60), value: text(60) }),
    badgeBottom: text(60),
  }),
  highlights: z.array(card).length(4),
  scope: z.object({
    eyebrow: text(80),
    title: text(160),
    description: text(400),
    items: z.array(card).min(1).max(8),
    disclaimer: text(400),
  }),
  process: z.object({
    eyebrow: text(80),
    title: text(160),
    steps: z.array(card).min(1).max(8),
    cta: text(60),
    photo: image,
    checklistEyebrow: text(80),
    checklistTitle: text(160),
    checklist: z.array(text(400)).min(1).max(20),
    checklistNote: text(400),
  }),
  countries: z.object({
    eyebrow: text(80),
    title: text(160),
    description: text(400),
    regions: z.array(z.object({ id: z.enum(['asia', 'europe', 'americas-oceania']), title: text(80) })).min(1),
    items: z.array(featuredCountry).min(1).max(20),
    moreNote: text(200),
    moreLink: text(120),
  }),
  catalog: z.object({ eyebrow: text(80), title: text(160), description: text(400), searchPlaceholder: text(80), footnote: text(400), empty: text(300) }),
  supportServices: z.object({ eyebrow: text(120), title: text(160), cta: text(60) }),
  asean: z.object({
    eyebrow: text(60),
    title: text(120),
    description: text(500),
    primary: link,
    secondary: link,
    places: z.array(z.object({ name: text(60), image })).length(3),
  }),
  consultation: z.object({ title: text(160), description: text(400) }),
  faq: z.object({ title: text(160), description: text(400) }),
  crossSell: z.object({
    eyebrow: text(80),
    title: text(160),
    items: z.array(card.extend({ image, href: text(300), cta: text(60) })).length(3),
  }),
  finalCta: z.object({ title: text(160), description: text(400), primary: text(60) }),
})

export type VisaPageContent = z.infer<typeof visaPageContentSchema>

const TINT_BY_CLASS: Record<string, VisaPostcardTint> = {
  'from-[#ff7a59] via-[#ff9f43] to-[#ffd166]': 'cam',
  'from-[#17c3b2] via-[#4cc9f0] to-[#4361ee]': 'ngoc',
  'from-[#3a86ff] via-[#5e60ce] to-[#ff6b9a]': 'tim',
}

export const visaPageContentSeed: VisaPageContent = {
  seo: { title: visaServiceSeo.title, description: visaServiceSeo.description, ogImage: visaServiceSeo.ogImage },
  hero: {
    eyebrow: 'Dịch vụ visa · Minh Việt Travel Hải Phòng',
    title: 'Làm visa du lịch, công tác',
    titleHighlight: 'hồ sơ rõ ràng, đúng quy định',
    description:
      'Hơn 30 quốc gia và vùng lãnh thổ, từ Hàn Quốc, Nhật Bản, châu Âu, Mỹ, Úc đến Dubai, Ấn Độ, Thổ Nhĩ Kỳ. Minh Việt tư vấn đúng loại visa, gửi checklist theo hồ sơ của bạn và rà soát trước khi nộp.',
    primaryCta: 'Nhận tư vấn visa',
    photos: [
      { src: '/tour-tokyo.webp', alt: 'Núi Phú Sĩ và Tokyo mùa hoa anh đào', label: 'Nhật Bản' },
      { src: '/tour-europe.webp', alt: 'Làng ven hồ dưới chân núi tuyết ở châu Âu', label: 'Châu Âu' },
      { src: '/tour-korea.webp', alt: 'Cung điện cổ mùa lá đỏ ở Seoul', label: 'Hàn Quốc' },
    ],
    badgeTop: { caption: 'Checklist hồ sơ', value: 'theo từng nước' },
    badgeBottom: 'Hơn 30 quốc gia',
  },
  highlights: [
    { title: 'Hơn 30 quốc gia', text: 'Visa dán, e-visa, gia hạn' },
    { title: 'Checklist riêng', text: 'Theo nghề nghiệp, độ tuổi, mục đích' },
    { title: 'Rà soát trước khi nộp', text: 'Hạn chế thiếu sót, phải bổ sung' },
    { title: 'Đoàn doanh nghiệp', text: 'Kết hợp vé, khách sạn, MICE' },
  ],
  scope: {
    eyebrow: 'Minh Việt hỗ trợ gì',
    title: 'Đồng hành từ lúc chọn visa đến khi nhận hộ chiếu',
    description: 'Như có người quen làm hồ sơ nhiều lần đi cùng: bạn biết cần gì, làm trước việc nào, tránh sai sót nào.',
    items: visaServiceScope,
    disclaimer: 'Quyết định cấp visa thuộc cơ quan lãnh sự của nước đến. Minh Việt không cam kết kết quả và không làm giấy tờ sai sự thật.',
  },
  process: {
    eyebrow: 'Quy trình',
    title: 'Làm visa cùng Minh Việt trong 5 bước',
    steps: visaSteps,
    cta: 'Bắt đầu với bước 1',
    photo: { src: '/images/combo/trip-planning.jpg', alt: 'Cùng nhau lên kế hoạch chuyến đi trên bản đồ' },
    checklistEyebrow: 'Giấy tờ thường cần',
    checklistTitle: 'Checklist chung cho visa du lịch',
    checklist: commonVisaDocuments,
    checklistNote: 'Mỗi nước có danh mục riêng, xem chi tiết bên dưới. Danh mục chính thức luôn theo cơ quan lãnh sự tại thời điểm nộp.',
  },
  countries: {
    eyebrow: 'Các nước được hỏi nhiều nhất',
    title: 'Hồ sơ visa phổ biến: cách nộp và giấy tờ tham khảo',
    description:
      'Tóm tắt từ trang chính thức của đại sứ quán, trung tâm tiếp nhận thị thực và cổng thông tin chính phủ. Bấm vào nguồn để xem bản gốc.',
    regions: visaRegions,
    items: visaCountries.map(({ tint, ...country }) => ({ ...country, tint: tint ? TINT_BY_CLASS[tint] : undefined })),
    moreNote: 'Cần visa nước khác? Xem hơn 30 quốc gia ở mục',
    moreLink: 'Tất cả visa Minh Việt nhận làm',
  },
  catalog: {
    eyebrow: 'Hơn 30 quốc gia và vùng lãnh thổ',
    title: 'Tất cả visa Minh Việt nhận làm',
    description: 'Visa dán, e-visa, du lịch, công tác, thăm thân, gia hạn. Chọn khu vực hoặc gõ tên nước, rồi bấm nhận báo giá cho hồ sơ của bạn.',
    searchPlaceholder: 'Tìm nước, ví dụ: Dubai',
    footnote:
      'Thời gian xét duyệt là dự kiến, không tính thứ Bảy, Chủ nhật, ngày lễ và tùy cơ quan lãnh sự. Quyết định cấp visa thuộc về cơ quan lãnh sự.',
    empty: 'Chưa thấy nước bạn cần? Gửi yêu cầu, chuyên viên sẽ kiểm tra và báo lại cho bạn.',
  },
  supportServices: {
    eyebrow: 'Khách, đối tác nước ngoài đến Việt Nam',
    title: 'Visa và thủ tục cho người nước ngoài tại Việt Nam',
    cta: 'Nhận báo giá cho khách của bạn',
  },
  asean: {
    eyebrow: 'Không cần xin visa',
    title: 'Đông Nam Á: xách vali lên là đi',
    description:
      'Hộ chiếu phổ thông Việt Nam được miễn thị thực ngắn ngày khi du lịch các nước ASEAN. Chỉ cần hộ chiếu còn hạn từ 6 tháng, vé khứ hồi và một gói bảo hiểm du lịch cho yên tâm.',
    primary: { label: 'Bảo hiểm từ 140.000đ', href: '/insurance' },
    secondary: { label: 'Xem vé máy bay', href: '/ve-may-bay' },
    places: aseanVisaFree,
  },
  consultation: {
    title: 'Nhận báo giá visa cho hồ sơ của bạn',
    description: 'Để lại nước đến, ngày dự kiến đi và số người. Chuyên viên gọi lại, tư vấn loại visa và gửi checklist giấy tờ cho bạn.',
  },
  faq: {
    title: 'Câu hỏi thường gặp về visa',
    description: 'Giải đáp về thời gian, chi phí, hồ sơ, từng nước và visa đoàn doanh nghiệp. Chưa thấy câu trả lời? Gọi hotline để được hỗ trợ.',
  },
  crossSell: {
    eyebrow: 'Đi kèm hồ sơ visa',
    title: 'Chuẩn bị trọn chuyến đi ở một nơi',
    items: [
      {
        title: 'Bảo hiểm du lịch quốc tế',
        text: 'Nhiều nước yêu cầu bảo hiểm trong hồ sơ visa. Tính phí theo hành trình trong 1 phút.',
        image: { src: '/images/combo/gia-dinh.jpg', alt: 'Gia đình đi nghỉ dưỡng bên biển' },
        href: '/insurance',
        cta: 'Xem bảo hiểm du lịch',
      },
      {
        title: 'Vé máy bay',
        text: 'Đặt chỗ vé khứ hồi đúng lịch trình để nộp kèm hồ sơ, xuất vé khi có visa.',
        image: { src: '/images/combo/airplane-window.jpg', alt: 'Hành khách ngắm cảnh qua cửa sổ máy bay' },
        href: '/ve-may-bay',
        cta: 'Xem vé máy bay',
      },
      {
        title: 'Đoàn doanh nghiệp, MICE',
        text: 'Visa đoàn công tác, hội chợ, du lịch khen thưởng kết hợp vé, khách sạn, sự kiện.',
        image: { src: '/images/thuc-te/hop-van-phong.webp', alt: 'Buổi họp tư vấn tại văn phòng Minh Việt Travel' },
        href: '/mice',
        cta: 'Xem dịch vụ MICE',
      },
    ],
  },
  finalCta: {
    title: 'Sẵn sàng chuẩn bị hồ sơ visa?',
    description: 'Gửi yêu cầu để nhận checklist theo hồ sơ của bạn, hoặc nhắn Zalo, gọi hotline để chuyên viên tư vấn ngay.',
    primary: 'Nhận tư vấn visa',
  },
}
