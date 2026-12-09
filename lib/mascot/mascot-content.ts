import { z } from 'zod'

/**
 * Mascot "Phượng" (hoa phượng Hải Phòng), edited in Admin → Nội dung trang →
 * "Trợ lý Phượng (mọi trang)". No database change: one CMS page key, the
 * code seed below is what the site shows until something is published.
 *
 * Images are the owner's 12-state set (HUONG-DAN.md, 06/12/2026) copied to
 * public/images/mascot/phuong/ as WebP. Any of them can be swapped for an
 * image from the Media Library.
 *
 * Not a chat: the panel only links to Zalo, Messenger and the hotline.
 */

const MASCOT_DIR = '/images/mascot/phuong'
/** Public path of one state image, e.g. mascotImagePath('01-chao-don', 128). */
export const mascotImagePath = (state: string, size: 128 | 512) => `${MASCOT_DIR}/mv-phuong-${state}-${size}.webp`

const image = z.object({
  src: z.string().trim().min(1, 'Cần chọn ảnh').max(500),
  alt: z.string().trim().min(1, 'Cần mô tả ảnh').max(120),
})
const label = z.string().trim().min(1, 'Cần nhập chữ').max(40)
const text = z.string().trim().min(1, 'Cần nhập chữ').max(300)
/** One place in a page: on/off + image. */
const spot = z.object({ show: z.boolean(), image })
/** Empty = take the company value from Admin → Cài đặt. */
const optionalLink = z.string().trim().max(300)

export const mascotContentSchema = z.object({
  settings: z.object({
    /** Round button at the bottom right of every public page. */
    showButton: z.boolean(),
    /** Also on phones (above the Zalo / Gọi / Messenger bar). */
    showOnPhone: z.boolean(),
    /** Wave twice when a visitor arrives (once per visit, off when the device asks for less motion). */
    waveOnArrival: z.boolean(),
    /** Phượng on the 404 page, empty tour/news lists and after a form is sent. */
    showInPages: z.boolean(),
    /** Computer: Phượng takes the place of the floating Zalo button (it comes back if a visitor hides Phượng). */
    replaceDesktopZalo: z.boolean(),
  }),
  button: z.object({
    image,
    /** Read by screen readers and shown as a tooltip. */
    label,
    hideLabel: label,
  }),
  panel: z.object({
    image,
    title: label,
    /** {hotline} = hotline in Cài đặt (or the number below). */
    message: text,
    zaloLabel: label,
    /** Empty = Zalo link in Cài đặt. */
    zaloHref: optionalLink,
    messengerLabel: label,
    /** Empty = hide the Messenger button. */
    messengerHref: optionalLink,
    callLabel: label,
    /** Empty = hotline in Cài đặt. */
    phone: z.string().trim().max(20),
    hideLabel: label,
  }),
  notFound: z.object({
    image,
    title: label,
    message: text,
    homeLabel: label,
    contactLabel: label,
  }),
  emptyList: z.object({ image }),
  formSuccess: z.object({ image }),
  /** Phượng beside a section heading on service pages (HUONG-DAN bảng 12 trạng thái). */
  spots: z.object({
    spotMice: spot,
    spotCustomTour: spot,
    spotCommitment: spot,
    spotCelebration: spot,
    spotExplore: spot,
    spotBooking: spot,
    spotRelax: spot,
    spotLoading: spot,
  }),
})

export type MascotSpot = keyof MascotContent['spots']

export type MascotContent = z.infer<typeof mascotContentSchema>

export const MASCOT_CMS_KEY = 'tro-ly-phuong'

export const mascotSectionLabels: Record<keyof MascotContent, string> = {
  settings: 'Bật / tắt Phượng',
  button: 'Nút tròn góc dưới bên phải',
  panel: 'Bảng chào khi bấm nút ({hotline} = hotline trong Cài đặt; link để trống = lấy từ Cài đặt)',
  notFound: 'Trang không tìm thấy (404)',
  emptyList: 'Danh sách tour / bài viết trống',
  formSuccess: 'Sau khi khách gửi biểu mẫu',
  spots: 'Phượng cạnh tiêu đề khối trong các trang dịch vụ',
}

export const mascotContentSeed: MascotContent = {
  settings: { showButton: true, showOnPhone: true, waveOnArrival: true, showInPages: true, replaceDesktopZalo: true },
  button: {
    image: { src: mascotImagePath('01-chao-don', 512), alt: 'Phượng vẫy tay chào' },
    label: 'Phượng hỗ trợ',
    hideLabel: 'Ẩn Phượng',
  },
  panel: {
    image: { src: mascotImagePath('12-ho-tro', 512), alt: 'Phượng đeo tai nghe hỗ trợ khách' },
    title: 'Phượng đây!',
    message: 'Chào anh/chị, Phượng đây! Cần tư vấn tour hay vé, anh/chị nhắn Zalo hoặc gọi {hotline} để được hỗ trợ ngay.',
    zaloLabel: 'Nhắn Zalo',
    zaloHref: 'https://zalo.me/0934368132',
    messengerLabel: 'Messenger',
    messengerHref: 'https://m.me/dulichminhviet',
    callLabel: 'Gọi',
    phone: '',
    hideLabel: 'Ẩn Phượng trên web',
  },
  notFound: {
    image: { src: mascotImagePath('11-khong-tim-thay', 512), alt: 'Phượng bối rối vì không tìm thấy trang' },
    title: 'Phượng tìm mãi không thấy trang này',
    message: 'Đường dẫn có thể đã đổi hoặc trang đã gỡ. Anh/chị quay về trang chủ, hoặc nhắn Phượng qua Zalo, gọi {hotline} để được chỉ đường nhé.',
    homeLabel: 'Về trang chủ',
    contactLabel: 'Liên hệ tư vấn',
  },
  emptyList: {
    image: { src: mascotImagePath('11-khong-tim-thay', 512), alt: 'Phượng chưa tìm thấy kết quả' },
  },
  formSuccess: {
    image: { src: mascotImagePath('bs-hoan-tat', 512), alt: 'Phượng báo đã ghi nhận yêu cầu' },
  },
  spots: {
    spotMice: { show: true, image: { src: mascotImagePath('04-chuyen-nghiep', 512), alt: 'Phượng mặc vest, phong thái chuyên nghiệp' } },
    spotCustomTour: { show: true, image: { src: mascotImagePath('04-chuyen-nghiep', 512), alt: 'Phượng mặc vest, phong thái chuyên nghiệp' } },
    spotCommitment: { show: true, image: { src: mascotImagePath('05-dieu-phoi', 512), alt: 'Phượng cầm cờ dẫn đoàn' } },
    spotCelebration: { show: true, image: { src: mascotImagePath('06-chuc-mung', 512), alt: 'Phượng nâng cúp chúc mừng' } },
    spotExplore: { show: true, image: { src: mascotImagePath('07-kham-pha', 512), alt: 'Phượng cầm ống nhòm và bản đồ' } },
    spotBooking: { show: true, image: { src: mascotImagePath('08-len-duong', 512), alt: 'Phượng kéo vali, cầm vé lên đường' } },
    spotRelax: { show: true, image: { src: mascotImagePath('09-thu-gian', 512), alt: 'Phượng đeo kính râm thư giãn' } },
    spotLoading: { show: true, image: { src: mascotImagePath('10-dang-tai', 512), alt: 'Phượng đang tải dữ liệu' } },
  },
}

/** Replaces {hotline} in a CMS text. */
export const fillHotline = (value: string, hotline: string) => value.replaceAll('{hotline}', hotline)

/** Digits (and a leading +) for a tel: link; null when nothing dialable is left. */
export function telDigits(value: string): string | null {
  const digits = value.replace(/[^\d+]/g, '')
  return digits.replace(/\D/g, '').length >= 8 ? digits : null
}
