'use client'

import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import type { z } from 'zod'
import { cn } from '@/lib/utils'
import { ImageField, type ImageValue } from '@/components/admin/content-editor/media-picker'
import { PIPELINE_GUIDE_PATH_LABELS } from '@/lib/pipelines/guide-content'
import { COVER_KIND_NAMES, STUDENT_TONE_NAMES } from '@/lib/student-tours/student-tours-content'
import { MENTION_KIND_TEXT } from '@/lib/about/media-mentions'

/**
 * Builds a form straight from a page's Zod schema, so every page in
 * lib/cms/page-registry.ts gets an editor without hand-written forms.
 * Like a tailor working from the pattern: the schema says which pieces
 * exist and how big they may be, the form just cuts to it.
 *
 * - object        → a group of fields
 * - string        → text box (long text → textarea)
 * - number        → number box
 * - boolean       → checkbox
 * - enum          → dropdown
 * - array         → list with add / remove / move (unless the length is fixed)
 * - { src, alt }  → image picker (Media Library or upload)
 */

type AnySchema = z.ZodType
type Def = { type: string; shape?: Record<string, AnySchema>; element?: AnySchema; innerType?: AnySchema; entries?: Record<string, string> }
const defOf = (schema: AnySchema) => (schema as unknown as { _zod: { def: Def; bag: Record<string, unknown> } })._zod

/** optional/default/nullable/readonly wrappers → the schema inside. */
export function unwrap(schema: AnySchema): { schema: AnySchema; optional: boolean } {
  let current = schema
  let optional = false
  for (;;) {
    const def = defOf(current).def
    if (def.type === 'optional' || def.type === 'nullable' || def.type === 'default' || def.type === 'readonly' || def.type === 'prefault') {
      if (def.type !== 'readonly') optional = true
      current = def.innerType as AnySchema
      continue
    }
    return { schema: current, optional }
  }
}

function isImageSchema(schema: AnySchema): boolean {
  const def = defOf(schema).def
  if (def.type !== 'object' || !def.shape) return false
  return 'src' in def.shape && 'alt' in def.shape
}

const LABELS: Record<string, string> = {
  eyebrow: 'Dòng nhỏ phía trên',
  title: 'Tiêu đề',
  titleAccent: 'Tiêu đề (phần tô màu)',
  titleHighlight: 'Tiêu đề (phần tô màu)',
  headline: 'Tiêu đề lớn',
  headlineAccent: 'Tiêu đề lớn (phần tô màu)',
  subhead: 'Dòng mô tả',
  subtitle: 'Phụ đề',
  description: 'Mô tả',
  text: 'Nội dung',
  body: 'Nội dung',
  note: 'Ghi chú',
  label: 'Nhãn',
  href: 'Đường dẫn',
  url: 'Đường dẫn',
  image: 'Ảnh',
  images: 'Ảnh',
  photos: 'Ảnh',
  backgroundImage: 'Ảnh nền',
  scenes: 'Cảnh nền (điện thoại chỉ hiện ảnh đầu tiên)',
  video: 'Video nền .mp4 (chỉ chạy trên máy tính, để trống = chỉ hiện ảnh)',
  heroImage: 'Ảnh bìa',
  ogImage: 'Ảnh khi chia sẻ (đường dẫn)',
  items: 'Danh sách',
  steps: 'Các bước',
  choices: 'Lựa chọn',
  meals: 'Bữa ăn (vd: Ăn trưa, tối)',
  time: 'Giờ hoặc buổi (để trống được)',
  cards: 'Thẻ',
  points: 'Ý chính',
  question: 'Câu hỏi',
  answer: 'Trả lời',
  name: 'Tên',
  value: 'Giá trị',
  suffix: 'Hậu tố (vd. +)',
  valueText: 'Hiển thị dạng chữ (vd. 20 – 300, 24/7). Có chữ ở đây thì bỏ qua Giá trị',
  display: 'Kiểu hiển thị (year = năm, count = số)',
  source: 'Nguồn số liệu (nội bộ, không hiện trên web)',
  asOf: 'Cập nhật lúc (nội bộ)',
  priceFrom: 'Giá từ (để trống = Liên hệ báo giá)',
  journeyCount: 'Số hành trình (để trống = ẩn)',
  departures: 'Lịch khởi hành (để trống = Lịch đang cập nhật)',
  primaryCta: 'Nút chính',
  secondaryCta: 'Nút phụ',
  cta: 'Nút kêu gọi',
  metaTitle: 'Tiêu đề SEO',
  metaDescription: 'Mô tả SEO',
  alt: 'Mô tả ảnh',
  caption: 'Chú thích',
  canonicalPath: 'Đường dẫn chuẩn (canonical)',
  finalCta: 'Kêu gọi cuối trang',
  faqs: 'Câu hỏi thường gặp',
  faq: 'Hỏi đáp',
  icon: 'Biểu tượng',
  color: 'Màu biểu tượng',
  tag: 'Nhãn',
  badge: 'Nhãn nổi bật',
  ctaLabel: 'Chữ trên nút',
  ctaHref: 'Đường dẫn nút',
  // Menu đầu trang (lib/site-menu/site-menu.ts)
  columns: 'Cột trong bảng xổ xuống (để trống = mục thường)',
  links: 'Liên kết',
  heading: 'Tiêu đề cột',
  desc: 'Dòng mô tả nhỏ',
  highlight: 'Tô đỏ nổi bật',
  viewAllLabel: 'Chữ link "Xem tất cả" cuối bảng',
  taglines: 'Từ khóa giữa thanh trên cùng',
  showAccountLinks: 'Hiện link Tài khoản doanh nghiệp (trang yêu cầu cấp tài khoản)',
  accountLinkLabel: 'Chữ link Tài khoản doanh nghiệp',
  // Chân trang + trang Hỗ trợ (brief mục 12)
  published: 'Hiện trên website (chỉ bật khi đã có bản chính thức được duyệt)',
  stackUnderPrevious: 'Đặt ngay dưới cột phía trên (cùng một cột dọc)',
  autoRun: 'Bật chạy tự động lúc 06:00 sáng',
  maxOpen: 'Số chủ đề chưa xử lý tối đa trước khi tạm dừng gửi bài mới (1–10)',
  draftsPerDay: 'Số bài nháp mỗi ngày (1–5)',
  useForAiDrafts: 'Bài nháp AI tự có ảnh bìa thương hiệu',
  newsLabel: 'Nhãn vàng trên mẫu Bản tin (vd "Bản tin"; để trống = chỉ tên chuyên mục)',
  footerLeft: 'Dòng chân ảnh bên trái (vd minhviettravel.com)',
  styleNote: 'Quy tắc giọng văn thêm cho AI (mỗi dòng một ý)',
  bannedPhrases: 'Từ ngữ cấm (code tự kiểm tra)',
  disclaimer: 'Ghi chú cuối bài AI soạn',
  ctaTitle: 'Tiêu đề khối kêu gọi cuối bài',
  ctaDescription: 'Mô tả khối kêu gọi',
  sections: 'Các mục (mỗi mục: tiêu đề + nội dung; dòng bắt đầu bằng "- " là gạch đầu dòng)',
  effectiveNote: 'Dòng hiệu lực (vd. Có hiệu lực từ 01/01/2027)',
  contactNote: 'Câu nhắc liên hệ cuối trang',
  newsletter: 'Dải đăng ký bản tin',
  tagline: 'Câu giới thiệu',
  copyright: 'Dòng bản quyền (năm tự thêm phía trước)',
  channelsHeading: 'Tiêu đề khối Kết nối (QR, Zalo)',
  topics: 'Các nhóm câu hỏi',
  general: 'Nhóm Liên hệ & dịch vụ (Admin → Hỏi đáp → Hỏi đáp chung)',
  flight: 'Nhóm Vé máy bay',
  visa: 'Nhóm Visa',
  insurance: 'Nhóm Bảo hiểm',
  linkLabel: 'Chữ link sang trang dịch vụ',
  formLabel: 'Chữ nút gửi yêu cầu',
  contactLabel: 'Chữ nút trang Liên hệ',
  infoCard: 'Thẻ thông tin liên hệ',
  // Vé máy bay: slider ảnh đầu trang (lib/flight/flight-page-content.ts)
  minDeals: 'Số ưu đãi còn hạn tối thiểu để hiện khối (1–3; ít hơn thì khối tự ẩn, đủ thì tự hiện lại)',
  zaloTitle: 'Thẻ nhóm Zalo: tiêu đề (hiện khi có dưới 3 ưu đãi)',
  zaloText: 'Thẻ nhóm Zalo: nội dung',
  zaloCtaLabel: 'Thẻ nhóm Zalo: chữ nút',
  slides: 'Các ảnh slider (1–5 ảnh, ảnh trên cùng hiện đầu tiên)',
  autoplaySeconds: 'Tự chuyển ảnh sau (giây, 3–15)',
  insetImage: 'Ảnh nhỏ chồng góc',
  // Trợ lý Phượng (lib/mascot/mascot-content.ts)
  showButton: 'Hiện nút Phượng góc dưới bên phải',
  showOnPhone: 'Hiện nút Phượng trên điện thoại',
  waveOnArrival: 'Phượng vẫy tay khi khách mới vào',
  showInPages: 'Hiện Phượng trong trang (404, danh sách trống, sau khi gửi form, cạnh tiêu đề các trang dịch vụ)',
  replaceDesktopZalo: 'Máy tính: Phượng thay nút Zalo nổi (tắt = hiện cả hai nút)',
  spotMice: 'Trang Sự kiện & MICE: khối Giải pháp (ảnh 04 chuyên nghiệp)',
  spotCustomTour: 'Trang Tour thiết kế: khối Loại chương trình (ảnh 04)',
  spotCommitment: 'Khối Năng lực ở trang MICE (ảnh 05 điều phối)',
  spotCelebration: 'Tour thiết kế: khối Chương trình gợi ý, Gala (ảnh 06 chúc mừng)',
  spotExplore: 'Khám phá Hải Phòng (ảnh 07 khám phá)',
  spotBooking: 'Trang Visa và Vé máy bay: khối đặt dịch vụ (ảnh 08 lên đường)',
  spotRelax: 'Trang Khách sạn và Du thuyền (ảnh 09 thư giãn)',
  spotLoading: 'Màn hình chờ khi tải trang Vé máy bay (ảnh 10 đang tải)',
  channels: 'Khối Kết nối nhanh',
  map: 'Khối bản đồ',
  bottom: 'Dòng cuối trang',
  // Trang chủ → Doanh nghiệp & MICE → dải ảnh sự kiện
  moments: 'Dải ảnh sự kiện thật (ngay dưới khối MICE; chỉ ảnh, không ghi tên khách hàng)',
  show: 'Hiện trên website',
  members: 'Thành viên',
  role: 'Chức danh',
  posts: 'Bài tuyển dụng',
  apply: 'Khối đăng ký',
  zaloLabel: 'Chữ nút Zalo',
  hotlineLabel: 'Chữ nút hotline',
  formHref: 'Đường dẫn nút form',
  // Trang chủ → Hành trình & năng lực (brief mục 04)
  leaderMessage: 'Thông điệp từ lãnh đạo',
  showStats: 'Lặp lại dãy số liệu (50+, 20 – 300, 24/7) trong khối này',
  approved: 'Đã được lãnh đạo duyệt (bật thì hiện trên web)',
  message: 'Toàn văn thông điệp (cách 1 dòng trống = đoạn mới)',
  signOff: 'Lời kết (vd. Trân trọng,)',
  jobTitle: 'Chức vụ',
  journey: 'Hành trình hình thành và phát triển',
  foundedLabel: 'Mốc thành lập (năm lấy từ Cài đặt → Công ty)',
  brandLabel: 'Mốc thương hiệu (năm lấy từ Cài đặt → Công ty)',
  capability: 'Năng lực tổ chức đoàn',
  category: 'Phân loại',
  // Trang chủ → dải logo đối tác (brief mục 05). Logo sửa ở Admin → Đối tác.
  partners: 'Dải logo đối tác (logo sửa ở Admin → Đối tác, bật "Trang chủ")',
  phoneColumns: 'Điện thoại: số logo mỗi hàng',
  phoneRows: 'Điện thoại: tối đa số hàng',
  tabletColumns: 'Máy tính bảng: số logo mỗi hàng',
  tabletRows: 'Máy tính bảng: tối đa số hàng',
  desktopColumns: 'Máy tính: số logo mỗi hàng',
  desktopRows: 'Máy tính: tối đa số hàng',
  viewAll: 'Link xem tất cả (để trống = ẩn)',
  link: 'Liên kết',
  // Trang chủ → Khối tư vấn (brief mục 08, 09)
  serviceOptions: 'Danh sách "Nhu cầu quan tâm" (Giá trị = mã nội bộ, giữ nguyên; Nhãn = chữ khách thấy)',
  groupSizeLabel: 'Nhãn ô số khách',
  groupSizePlaceholder: 'Gợi ý trong ô số khách',
  guestTypeLabel: 'Nhãn ô đối tượng khách',
  guestTypeOptions: 'Danh sách đối tượng khách (để trống = ẩn ô này)',
  extraInterestsLabel: 'Nhãn nhóm "cần tư vấn thêm"',
  extraInterests: 'Các lựa chọn tư vấn thêm (để trống = ẩn)',
  nextSteps: 'Câu báo bước tiếp theo sau khi gửi',
  // Khám phá Hải Phòng (brief mục 06, 07, 08)
  teaser: 'Khối giới thiệu ở trang chủ',
  intro: 'Lời giới thiệu',
  heritage: 'Di sản thế giới',
  recognition: 'Danh hiệu (ghi đúng tên chính thức)',
  routes: 'Ba lối khám phá',
  gallery: 'Ảnh phụ (tối đa 4)',
  places: 'Điểm đến tiêu biểu',
  itineraries: 'Hành trình',
  priceNote: 'Câu thay cho giá (không đăng giá nội bộ)',
  duration: 'Thời lượng',
  audience: 'Phù hợp với',
  days: 'Lịch trình theo ngày',
  stops: 'Các điểm dừng / hoạt động',
  highlights: 'Điểm nhấn',
  clips: 'Các video (ô chưa có link thì không hiện trên web)',
  youtubeUrl: 'Link YouTube (dán link video, vd. https://youtu.be/…)',
  clipTitle: 'Tên video (để trống = lấy tên chủ đề)',
  credit: 'Nguồn video (vd. tên đơn vị quay; để trống = ẩn)',
  cover: 'Ảnh bìa video (không bắt buộc, bỏ trống = ảnh bìa trên YouTube)',
  business: 'Doanh nghiệp & chuyên gia nước ngoài',
  audiences: 'Nhóm khách',
  servicesTitle: 'Tiêu đề nhóm dịch vụ',
  services: 'Dịch vụ (chỉ ghi nhà cung cấp, giá khi đã xác nhận)',
  consult: 'Biểu mẫu tư vấn',
  // Thuê xe (brief mục 23)
  areaNote: 'Dòng khu vực phục vụ (để trống = ẩn)',
  noPriceLabel: 'Chữ thay cho giá khi chưa có giá',
  mode: 'Hình thức (ghep = xe ghép, bao = bao xe, san-bay = sân bay, tu-lai = tự lái)',
  modes: 'Hình thức phù hợp (nút "Hỏi xe này" chọn sẵn mục đầu)',
  from: 'Điểm đi / đón',
  to: 'Điểm đến',
  bothWays: 'Chạy hai chiều (⇄)',
  vehicles: 'Loại xe',
  priceMin: 'Giá bán thấp nhất (đồng; để trống = Liên hệ báo giá)',
  priceMax: 'Giá bán cao nhất (đồng; để trống = một mức giá)',
  twoSeatMin: 'Xe ghép: giá 2 ghế, thấp nhất (đồng)',
  twoSeatMax: 'Xe ghép: giá 2 ghế, cao nhất (đồng)',
  priceConfirmed: 'Giá đã xác nhận (tắt = hiện "Liên hệ báo giá")',
  schedule: 'Giờ chạy (chỉ ghi khi đã xác nhận; để trống = ẩn)',
  seats: 'Số chỗ',
  examples: 'Mẫu xe tham khảo (để trống = ẩn)',
  luggage: 'Hành lý (chỉ ghi khi đã xác nhận; để trống = ẩn)',
  amenities: 'Tiện nghi (chỉ ghi khi đã xác nhận)',
  serves: 'Phục vụ tuyến / nhu cầu',
  priceBasis: 'Cách tính giá',
  vehicle: 'Loại xe',
  price: 'Giá bán (đồng; để trống = Liên hệ báo giá)',
  unit: 'Đơn vị (vd. 1 chiều, /ngày)',
  vehicleName: 'Tên xe',
  area: 'Khu vực',
  dailyRates: 'Giá theo ngày',
  longRates: 'Giá theo tuần, tháng',
  specs: 'Thông số (quãng đường, km miễn phí, phí vượt km)',
  delivery: 'Phí giao nhận xe',
  terms: 'Điều kiện (chỉ ghi điều đã xác nhận)',
  submitLabel: 'Chữ nút gửi',
  searchTitle: 'Tiêu đề ô tìm xe',
  searchButton: 'Chữ nút Tìm xe',
  quoteButton: 'Chữ nút Nhận báo giá',
  searchNote: 'Ghi chú dưới ô tìm xe',
  accent: 'Tiêu đề (phần tô màu)',
  chips: 'Nhãn ngắn dưới tiêu đề',
}

/** Labels that depend on where the field sits (checked by path suffix before LABELS). */
const PATH_LABELS: [suffix: string, label: string][] = [
  ['finalCta.phone', 'Hotline riêng cho khối tư vấn (để trống = dùng hotline trong Cài đặt → Công ty)'],
  ['finalCta.zaloHref', 'Link Zalo riêng cho khối tư vấn (để trống = dùng "Zalo tư vấn" trong Cài đặt)'],
  ['contact.hotline', 'Hotline riêng của trang (thay hotline công ty trên trang này)'],
  ['contact.zaloHref', 'Link Zalo riêng của trang (https://zalo.me/...)'],
  // Bình luận & Chia sẻ (brief mục 19; Email + SĐT bắt buộc từ 07/12/2026)
  ['form.contactEmailLabel', 'Nhãn ô Email (bắt buộc)'],
  ['form.contactEmailPlaceholder', 'Gợi ý trong ô Email'],
  ['form.contactPhoneLabel', 'Nhãn ô Số điện thoại (bắt buộc)'],
  ['form.contactPhonePlaceholder', 'Gợi ý trong ô Số điện thoại'],
  ['form.contactHint', 'Chú thích dưới ô Email/SĐT (không hiện công khai)'],
  ['form.bodyPrivacyNote', 'Dòng nhắc dưới ô Nội dung'],
  // Bài viết theo trang dịch vụ (khối bài liên quan, migration 0047)
  ['veMayBay.enabled', 'Hiện khối bài viết trên trang này (không có bài phù hợp thì tự ẩn)'],
  ['veMayBay.limit', 'Số bài tối đa (1–6)'],
  ['veMayBay.moreLabel', 'Nhãn liên kết “xem thêm” (để trống = không hiện)'],
  ['veMayBay.moreHref', 'Đường dẫn “xem thêm” (bắt đầu bằng /tin-tuc)'],
  ['veVuiChoi.enabled', 'Hiện khối bài viết trên trang này (không có bài phù hợp thì tự ẩn)'],
  ['veVuiChoi.limit', 'Số bài tối đa (1–6)'],
  ['veVuiChoi.moreLabel', 'Nhãn liên kết “xem thêm” (để trống = không hiện)'],
  ['veVuiChoi.moreHref', 'Đường dẫn “xem thêm” (bắt đầu bằng /tin-tuc)'],
  ['expiredNotice.text', 'Ghi chú khi bài đã hết hạn ({date} = ngày hết hạn)'],
  // Tour học sinh, sinh viên: khối cam kết của người sáng lập
  ['pledge', 'Lời cam kết của người sáng lập'],
  ['pledge.enabled', 'Hiện khối cam kết'],
  ['pledge.showPhoto', 'Hiện ảnh chân dung (tắt = khối chỉ có chữ)'],
  ['pledge.photo', 'Ảnh chân dung (ảnh đứng, mặt ở nửa trên)'],
  ['pledge.quote', 'Lời cam kết (không cần gõ dấu ngoặc kép)'],
  ['pledge.name', 'Họ và tên'],
  ['pledge.role', 'Chức danh'],
  // Tour ghép: nút và form trên trang chi tiết (lib/group-tours/cms-content.ts)
  ['compare.label', 'Chữ cạnh ô tick trên thẻ tour'],
  ['compare.checkedLabel', 'Chữ khi đã tick'],
  ['compare.fullLabel', 'Chữ ở các tour còn lại khi đã chọn đủ 4 tour'],
  ['compare.tooltip', 'Lời giải thích khi rê chuột lên ô tick'],
  ['compare.listHint', 'Câu hướng dẫn ở đầu danh sách tour'],
  ['compare.pickMore', 'Thanh cuối màn hình: khi mới chọn 1 tour'],
  ['compare.canAddMore', 'Thanh cuối màn hình: khi đã chọn 2–3 tour'],
  // Chương trình mẫu Tour thiết kế riêng (lib/custom-tour/sample-programs-content.ts)
  ['listing.tabs', 'Tab đầu danh sách (phù hợp với ai)'],
  ['tabs.all', 'Tab hiện tất cả'],
  ['tabs.family', 'Tab nhóm gia đình'],
  ['tabs.company', 'Tab doanh nghiệp'],
  ['tabs.both', 'Tab phù hợp cả hai'],
  ['tabs.familyOnly', 'Trong tab gia đình: tiêu đề nhóm "chỉ dành cho gia đình"'],
  ['tabs.alsoFamily', 'Trong tab gia đình: tiêu đề nhóm "cũng phù hợp"'],
  ['tabs.companyOnly', 'Trong tab doanh nghiệp: tiêu đề nhóm "chỉ dành cho doanh nghiệp"'],
  ['tabs.alsoCompany', 'Trong tab doanh nghiệp: tiêu đề nhóm "cũng phù hợp"'],
  ['listing.priceNote', 'Câu thay cho giá khi chưa điền giá tham khảo'],
  ['listing.priceFromLabel', 'Chữ đứng trước giá tham khảo'],
  ['listing.priceUnit', 'Đơn vị giá tham khảo'],
  ['detail.choiceBadge', 'Nhãn khi có nhiều lựa chọn trong ngày ({n} = số lựa chọn)'],
  ['detail.choiceLabel', 'Chữ trên từng lựa chọn (tự đánh số 1, 2)'],
  ['quote.dateButton', 'Ngày CHƯA có giá: chữ trên nút ({date} = ngày khách chọn)'],
  ['quote.dateHint', 'Tour CHƯA có giá: câu nhắc trên lịch khởi hành'],
  ['quote.booking', 'Khi tour ĐÃ có giá'],
  ['quote.booking.title', 'Chữ trên nút và tiêu đề form'],
  ['quote.booking.dateButton', 'Chữ trên nút khi đã chọn ngày ({date} = ngày khách chọn)'],
  ['quote.booking.dateHint', 'Câu nhắc trên lịch khởi hành'],
  ['quote.booking.buttonNote', 'Câu nhắc dưới nút và dưới nút gửi của form'],
  ['quote.booking.eyebrow', 'Dòng nhỏ phía trên tiêu đề form'],
  ['quote.booking.formNote', 'Câu nhắc ngay trên form'],
  ['quote.booking.submitLabel', 'Chữ trên nút gửi của form'],
  ['quote.booking.successMessage', 'Câu hiện sau khi khách gửi form'],
  ['daily.enabled', 'Bật tin nhắc đăng bài 08:00 trong Telegram'],
  ['decor.enabled', 'Hiện các hình trang trí (tắt = ẩn cả 5 hình)'],
  ['decor.hero', 'Đầu trang, góc dưới bên phải (gợi ý: Nhà hát Lớn)'],
  ['decor.routes', 'Mục Ba lối khám phá, góc trên bên phải (gợi ý: cổng đền Kiếp Bạc; chỉ hiện trên máy tính)'],
  ['decor.journeys', 'Mục Hành trình gợi ý, góc trên bên trái (gợi ý: cành hoa phượng)'],
  ['decor.news', 'Mục Tin tức, góc trên bên phải (gợi ý: bát bánh đa cua; chỉ hiện trên máy tính)'],
  ['decor.business', 'Mục Doanh nghiệp, góc trên bên phải (gợi ý: voọc Cát Bà; chỉ hiện trên máy tính)'],
  ['videos.enabled', 'Hiện khối video (chưa có link nào thì khối tự ẩn)'],
  ['videos.allLabel', 'Chữ trên nút xem tất cả chủ đề'],
  ['videos.topics', 'Các chủ đề video'],
  // Giới thiệu: khối Xuất hiện trên (lib/about/media-mentions.ts)
  ['mediaMentions.mentions', 'Danh sách báo, đài, hiệp hội, danh bạ'],
  ['routeBoard.routes', 'Các tuyến (mỗi tuyến một dòng giá; tắt "Hiện trên website" để ẩn)'],
]

function labelFor(path: string[]): string {
  const joined = path.join('.')
  const key = path[path.length - 1] ?? ''
  if (path[0] === 'mediaMentions' && path.length > 2 && MENTION_FIELD_LABELS[key]) return MENTION_FIELD_LABELS[key]
  if (path[0] === 'decor' && path.length > 2 && DECOR_FIELD_LABELS[key]) return DECOR_FIELD_LABELS[key]
  if (path.length === 3 && PROGRAM_FIELD_LABELS[path[0]]?.[key]) return PROGRAM_FIELD_LABELS[path[0]][key]
  const match = [...PATH_LABELS, ...PIPELINE_GUIDE_PATH_LABELS].find(([suffix]) => joined === suffix || joined.endsWith(`.${suffix}`))
  return match ? match[1] : humanize(path[path.length - 1] ?? '')
}

function humanize(key: string): string {
  if (LABELS[key]) return LABELS[key]
  const words = key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[-_]/g, ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

const LONG_KEYS = /description|text|body|answer|subhead|note|intro|summary|content|excerpt|howToApply/i

/** Fields inside a list have an index in their path, so these match on the key alone. */
/** Lists inside one Tour học sinh programme (components/admin/student-tours/student-program-fields.tsx). */
const PROGRAM_FIELD_LABELS: Record<string, Record<string, string>> = {
  schedule: { time: 'Giờ (chương trình nhiều ngày: ghi "N1 · 06:30", "N2 · 08:00")', title: 'Hoạt động', description: 'Mô tả (để trống được)' },
  tags: { label: 'Chữ trên nhãn', tone: 'Màu theo mạch nội dung' },
}

const MENTION_FIELD_LABELS: Record<string, string> = {
  kind: 'Loại',
  outlet: 'Tên báo, đài, hiệp hội hoặc danh bạ',
  date: 'Ngày (vd. 18/12/2026 hoặc Tháng 4/2026; có thể để trống)',
  summary: 'Mô tả ngắn (có thể để trống)',
  link: 'Link (bài trên web mình, vd. /tin-tuc/..., hoặc https://...)',
  image: 'Ảnh ngang (để trống = nền màu ghi tên báo, đài, hiệp hội)',
  imagePosition: 'Phần ảnh giữ lại khi cắt khung (để trống = phần trên)',
}

/** Khám phá Hải Phòng → hình 3D trang trí: every slot has the same boxes. */
const DECOR_FIELD_LABELS: Record<string, string> = {
  show: 'Hiện hình này',
  image: 'Ảnh PNG hoặc WebP nền trong suốt, nên vuông 1000px trở lên (chưa có ảnh = không hiện gì)',
  size: 'Cỡ hình',
  tilt: 'Độ nghiêng (-45 đến 45; số âm = nghiêng sang trái, 0 = thẳng)',
  float: 'Trôi nhẹ lên xuống',
}

/** Vietnamese names of dropdown options, by list and field. Options not listed show their stored value. */
const OPTION_LABELS: Record<string, Record<string, string>> = {
  'tone.tone': STUDENT_TONE_NAMES,
  'tags.tone': STUDENT_TONE_NAMES,
  'coverKind.coverKind': COVER_KIND_NAMES,
  'mediaMentions.kind': Object.fromEntries(Object.entries(MENTION_KIND_TEXT).map(([kind, t]) => [kind, t.label])),
  'decor.size': { small: 'Nhỏ', medium: 'Vừa', large: 'Lớn' },
  'mediaMentions.imagePosition': { top: 'Phần trên', center: 'Phần giữa', bottom: 'Phần dưới' },
}

export type FieldErrors = Map<string, string>

type FieldProps = {
  schema: AnySchema
  value: unknown
  onChange: (value: unknown) => void
  path: string[]
  label: string
  errors: FieldErrors
  readOnly: boolean
}

const INPUT =
  'w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-mv-journey-blue focus:outline-none disabled:opacity-60'

function ErrorText({ path, errors }: { path: string[]; errors: FieldErrors }) {
  const message = errors.get(path.join('.'))
  return message ? <p className="mt-1 text-xs text-destructive">{message}</p> : null
}

export function SchemaField(props: FieldProps) {
  const { schema: raw, value, onChange, path, label, errors, readOnly } = props
  const { schema, optional } = unwrap(raw)
  const zod = defOf(schema)
  const def = zod.def
  const key = path[path.length - 1] ?? ''

  if (isImageSchema(schema)) {
    return (
      <div>
        <ImageField
          label={label}
          value={(value as ImageValue | undefined) ?? null}
          optional={optional}
          readOnly={readOnly}
          onChange={(next) => onChange(next ?? undefined)}
          contain={path[0] === 'decor'}
          extraKeys={Object.keys(def.shape ?? {}).filter((k) => !['src', 'alt', 'width', 'height'].includes(k))}
        />
        <ErrorText path={path} errors={errors} />
        <ErrorText path={[...path, 'src']} errors={errors} />
        <ErrorText path={[...path, 'alt']} errors={errors} />
      </div>
    )
  }

  if (def.type === 'object' && def.shape) {
    const obj = (value as Record<string, unknown> | undefined) ?? {}
    return (
      <fieldset className={cn('space-y-3', path.length > 1 && 'rounded-xl border border-border/70 p-3')}>
        {path.length > 1 && <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</legend>}
        {Object.entries(def.shape).map(([childKey, childSchema]) => (
          <SchemaField
            key={childKey}
            schema={childSchema}
            value={obj[childKey]}
            onChange={(v) => onChange({ ...obj, [childKey]: v })}
            path={[...path, childKey]}
            label={labelFor([...path, childKey])}
            errors={errors}
            readOnly={readOnly}
          />
        ))}
      </fieldset>
    )
  }

  if (def.type === 'array' && def.element) {
    const list = Array.isArray(value) ? value : []
    const bag = zod.bag as { minimum?: number; maximum?: number; length?: number }
    const fixed = typeof bag.length === 'number'
    const canAdd = !readOnly && !fixed && (bag.maximum === undefined || list.length < bag.maximum)
    const canRemove = !readOnly && !fixed && list.length > (bag.minimum ?? 0)
    const element = def.element
    const elementIsScalar = ['string', 'number'].includes(defOf(unwrap(element).schema).def.type)
    const move = (from: number, to: number) => {
      const next = [...list]
      const [item] = next.splice(from, 1)
      next.splice(to, 0, item)
      onChange(next)
    }
    return (
      <div className="space-y-2">
        <p className="text-sm font-medium text-foreground">
          {label} <span className="font-normal text-muted-foreground">({list.length})</span>
        </p>
        {list.map((item, i) => (
          <div key={i} className="flex gap-2 rounded-xl bg-secondary/30 p-2.5">
            <div className="min-w-0 flex-1">
              <SchemaField
                schema={element}
                value={item}
                onChange={(v) => onChange(list.map((x, j) => (j === i ? v : x)))}
                path={[...path, String(i)]}
                label={elementIsScalar ? `${i + 1}.` : `${label} ${i + 1}`}
                errors={errors}
                readOnly={readOnly}
              />
            </div>
            {!readOnly && (
              <div className="flex shrink-0 flex-col gap-1">
                <button type="button" aria-label="Đưa lên" disabled={i === 0} onClick={() => move(i, i - 1)} className="rounded-md p-1 text-muted-foreground hover:bg-secondary disabled:opacity-30">
                  <ArrowUp className="size-4" />
                </button>
                <button type="button" aria-label="Đưa xuống" disabled={i === list.length - 1} onClick={() => move(i, i + 1)} className="rounded-md p-1 text-muted-foreground hover:bg-secondary disabled:opacity-30">
                  <ArrowDown className="size-4" />
                </button>
                {canRemove && (
                  <button type="button" aria-label="Xóa" onClick={() => onChange(list.filter((_, j) => j !== i))} className="rounded-md p-1 text-destructive hover:bg-destructive/10">
                    <Trash2 className="size-4" />
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
        {canAdd && (
          <button
            type="button"
            onClick={() => onChange([...list, list.length > 0 ? structuredClone(list[list.length - 1]) : elementIsScalar ? '' : {}])}
            className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-border px-3 py-1.5 text-sm text-mv-journey-blue hover:bg-secondary/40"
          >
            <Plus className="size-4" /> Thêm
          </button>
        )}
        <ErrorText path={path} errors={errors} />
      </div>
    )
  }

  if (def.type === 'boolean') {
    return (
      <label className="flex items-center gap-2 text-sm text-foreground">
        <input type="checkbox" checked={Boolean(value)} disabled={readOnly} onChange={(e) => onChange(e.target.checked)} className="size-4" />
        {label}
      </label>
    )
  }

  if (def.type === 'enum' && def.entries) {
    const optionLabels = OPTION_LABELS[`${path[0]}.${key}`] ?? {}
    return (
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-foreground">{label}</span>
        <select className={INPUT} value={String(value ?? '')} disabled={readOnly} onChange={(e) => onChange(e.target.value || undefined)}>
          {optional && <option value="">(không chọn)</option>}
          {Object.values(def.entries).map((v) => (
            <option key={v} value={v}>
              {optionLabels[String(v)] ?? v}
            </option>
          ))}
        </select>
        <ErrorText path={path} errors={errors} />
      </label>
    )
  }

  if (def.type === 'number') {
    return (
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-foreground">{label}</span>
        <input
          type="number"
          className={cn(INPUT, 'max-w-40')}
          value={typeof value === 'number' ? value : ''}
          disabled={readOnly}
          onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))}
        />
        <ErrorText path={path} errors={errors} />
      </label>
    )
  }

  if (def.type === 'string') {
    const text = typeof value === 'string' ? value : ''
    const long = LONG_KEYS.test(key) || text.length > 90
    return (
      <label className="block text-sm">
        <span className="mb-1 block font-medium text-foreground">{label}</span>
        {long ? (
          <textarea className={INPUT} rows={Math.min(8, Math.max(2, Math.ceil(text.length / 90)))} value={text} disabled={readOnly} onChange={(e) => onChange(optional && e.target.value === '' ? undefined : e.target.value)} />
        ) : (
          <input className={INPUT} value={text} disabled={readOnly} onChange={(e) => onChange(optional && e.target.value === '' ? undefined : e.target.value)} />
        )}
        <ErrorText path={path} errors={errors} />
      </label>
    )
  }

  // Unions, records, literals: rare in page copy. Show the value, keep it unchanged.
  return (
    <div className="text-sm">
      <span className="mb-1 block font-medium text-foreground">{label}</span>
      <pre className="overflow-x-auto rounded-lg bg-secondary/40 p-2 text-xs text-muted-foreground">{JSON.stringify(value, null, 2)}</pre>
    </div>
  )
}

export { humanize }
