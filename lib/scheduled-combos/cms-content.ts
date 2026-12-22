import { z } from 'zod'

/** Fixed text around the combos with dates and prices. Edited in Admin → Nội dung trang. */
const line = z.string().trim().min(1).max(200)
const note = z.string().trim().max(500)

export const SCHEDULED_COMBO_CMS_KEY = 'combo-co-lich' as const

export const scheduledComboContentSchema = z.object({
  hero: z.object({ title: line, description: note, primary: line, secondary: line, image: z.object({ src: z.string().trim().min(1), alt: line }) }),
  listing: z.object({ title: line, fromLabel: line, all: line, empty: note, adultFrom: line, perPerson: line, askPrice: line, nextDate: line, duration: line, stay: line, choose: line, onRequest: line, onRequestText: note }),
  components: z.object({ FLIGHT: line, HOTEL: line, TICKET: line, TRANSFER: line, MEAL: line, TOUR: line, CRUISE: line }),
  availability: z.object({ OPEN: line, LIMITED: line, FULL: line, ASK: line }),
  detail: z.object({
    classTitle: line,
    dateTitle: line,
    flightTitle: line,
    calendarNote: note,
    /** {ngay} = "nhận yêu cầu trước giờ đi" of the combo, in days. */
    cutoffNote: line.default('Nhận đặt chỗ trước ngày đi ít nhất {ngay} ngày.'),
    /** {luc} = when the seats were last checked, Vietnam time. */
    seatsChecked: line.default('Số chỗ cập nhật lúc {luc}'),
    askShort: line,
    outbound: line,
    inbound: line,
    returnUnknown: line,
    totalLabel: line,
    /** {so} = number of guests, so the total is never read as the price of one person. */
    totalFor: line.default('cho {so} khách'),
    included: note,
    missing: line,
    soloNote: note,
    noPriceNote: note,
    submit: line,
    zalo: line,
    confirmNote: note,
    highlights: line,
    includes: line,
    excludes: line,
    notes: line,
    policy: line,
    noDates: note,
    formTitle: line,
    formText: note,
    /** {tuoi} = lowest age that has a price. */
    infant: line,
    /** Flight combos only: the share of the air fare, because the file has no amount. */
    infantPrice: line.default('10% giá vé máy bay'),
    extrasTitle: line,
    extras: z.array(z.object({ label: line, href: z.string().trim().min(1).max(500) })).max(6),
  }),
})
export type ScheduledComboContent = z.infer<typeof scheduledComboContentSchema>

export const scheduledComboContentSeed: ScheduledComboContent = {
  hero: {
    title: 'Combo du lịch có sẵn ngày đi và giá',
    description: 'Chọn ngày, chọn hạng khách sạn và biết ngay giá cho từng người. Minh Việt xác nhận chỗ rồi mới nhận thanh toán.',
    primary: 'Xem ngày còn chỗ',
    secondary: 'Combo theo yêu cầu',
    image: { src: '/images/combo/phu-quoc-sunset.jpg', alt: 'Hoàng hôn trên biển Phú Quốc' },
  },
  listing: {
    title: 'Combo có lịch và giá',
    fromLabel: 'Khởi hành từ',
    all: 'Tất cả',
    empty: 'Chưa có combo khớp lựa chọn này. Bỏ bớt bộ lọc, hoặc gửi yêu cầu để Minh Việt tìm giúp.',
    adultFrom: 'Người lớn, từ',
    perPerson: 'Giá cho 1 người',
    askPrice: 'Liên hệ',
    nextDate: 'Ngày đi gần nhất',
    duration: 'Thời gian',
    stay: 'Lưu trú',
    choose: 'Chọn ngày',
    onRequest: 'Combo theo yêu cầu',
    onRequestText: 'Cho Minh Việt biết ngày đi và số người, tư vấn viên gửi báo giá riêng.',
  },
  components: { FLIGHT: 'Vé máy bay', HOTEL: 'Khách sạn', TICKET: 'Vé vui chơi', TRANSFER: 'Xe đưa đón', MEAL: 'Ăn uống', TOUR: 'Tour tham quan', CRUISE: 'Du thuyền' },
  availability: { OPEN: 'Còn chỗ', LIMITED: 'Sắp hết chỗ', FULL: 'Hết chỗ', ASK: 'Liên hệ xác nhận chỗ' },
  detail: {
    classTitle: 'Hạng khách sạn',
    dateTitle: 'Ngày đi',
    flightTitle: 'Giờ bay',
    calendarNote: 'Giá trong lịch là giá người lớn thấp nhất trong ngày theo hạng đã chọn, tính bằng nghìn đồng.',
    cutoffNote: 'Nhận đặt chỗ trước ngày đi ít nhất {ngay} ngày.',
    seatsChecked: 'Số chỗ cập nhật lúc {luc}',
    askShort: 'Hỏi giá',
    outbound: 'Đi',
    inbound: 'Về',
    returnUnknown: 'Giờ bay về báo khi xác nhận chỗ',
    totalLabel: 'Tạm tính',
    totalFor: 'cho {so} khách',
    included: 'Đã tính cho tất cả khách đã chọn.',
    missing: 'Chưa gồm giá của',
    soloNote: 'Đi một mình có thể thêm phụ thu phòng đơn, tư vấn viên sẽ báo.',
    noPriceNote: 'Ngày này đã có chuyến bay nhưng chưa có giá. Gửi yêu cầu để được báo giá.',
    submit: 'Gửi yêu cầu giữ chỗ',
    zalo: 'Nhắn Zalo',
    confirmNote: 'Minh Việt gọi lại để xác nhận chỗ và giá trước khi thanh toán. Tuổi của trẻ tính theo ngày khởi hành.',
    highlights: 'Điểm nổi bật',
    includes: 'Đã gồm',
    excludes: 'Chưa gồm',
    notes: 'Lưu ý',
    policy: 'Điều kiện đổi, hủy',
    noDates: 'Lịch mới đang được cập nhật. Để lại số điện thoại, Minh Việt báo ngay khi có ngày đi.',
    formTitle: 'Gửi yêu cầu giữ chỗ',
    formText: 'Để lại số điện thoại. Tư vấn viên gọi lại báo chỗ và tổng chi phí.',
    infant: 'Bé dưới {tuoi} tuổi',
    infantPrice: '10% giá vé máy bay',
    extrasTitle: 'Mua thêm',
    extras: [
      { label: 'Tour ghép trong nước', href: '/tour-ghep-trong-nuoc' },
      { label: 'Vé VinWonders, Safari, Sun World', href: '/ve-vui-choi' },
    ],
  },
}

export const SCHEDULED_COMBO_CMS_PAGE = {
  key: SCHEDULED_COMBO_CMS_KEY,
  label: 'Combo du lịch có lịch và giá',
  path: '/combo',
  pageType: 'SERVICE_HUB' as const,
  schema: scheduledComboContentSchema,
  seed: scheduledComboContentSeed,
  sectionLabels: {
    hero: 'Đầu trang Combo du lịch (chỉ hiện khi có combo đang đăng)',
    listing: 'Danh sách combo và bộ lọc',
    components: 'Tên các thành phần trong combo',
    availability: 'Chữ báo tình trạng chỗ',
    detail: 'Trang chi tiết combo: lịch, tính giá, form',
  },
}
