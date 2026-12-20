import { z } from 'zod'

/**
 * Fixed text around the hotel spec card (design 15/12/2026 §6: "mọi chữ cố
 * định đưa vào CMS"). Edited in Admin → Nội dung trang → "Khách sạn: thẻ
 * thông số và bộ lọc". The data itself (rooms, policies...) is per hotel in
 * Admin → Showroom.
 */

const line = z.string().trim().min(1).max(200)
const note = z.string().trim().max(400)

export const HOTEL_SPEC_CMS_KEY = 'hotel-spec' as const

export const hotelSpecContentSchema = z.object({
  tiles: z.object({
    type: line,
    rooms: line,
    checkInOut: line,
    beach: line,
    pool: line,
    breakfast: line,
    airport: line,
    meeting: line,
    host: line,
    experiences: line,
  }),
  sections: z.object({
    why: line,
    rooms: line,
    includes: line,
    dining: line,
    pools: line,
    location: line,
    policies: line,
    meeting: line,
    suitable: line,
    homestay: line,
  }),
  notes: z.object({
    cancellationFallback: note,
    childFallback: note,
    policyFooter: note,
    meetingFooter: note,
    roomsFooter: note,
  }),
  filters: z.object({
    title: line,
    propertyType: line,
    stars: line,
    starsUnverified: line,
    suitableFor: line,
    available: line,
    reset: line,
    empty: note,
    matching: line,
    facetBeach: line,
    facetPool: line,
    facetMeeting: line,
    facetKids: line,
    facetAirport: line,
  }),
  /** Stay boxes in the "Nhận báo giá" form on /hotels and each hotel page (audit 20/12, mục G). */
  quoteForm: z.object({
    title: line,
    checkIn: line,
    checkOut: line,
    rooms: line,
    adults: line,
    children: line,
    childAges: line,
    childAgesPlaceholder: line,
  }),
})
export type HotelSpecContent = z.infer<typeof hotelSpecContentSchema>

export const hotelSpecContentSeed: HotelSpecContent = {
  tiles: {
    type: 'Loại hình · Hạng',
    rooms: 'Số phòng',
    checkInOut: 'Nhận / Trả phòng',
    beach: 'Bãi biển',
    pool: 'Hồ bơi',
    breakfast: 'Ăn sáng',
    airport: 'Sân bay gần nhất',
    meeting: 'Hội trường lớn nhất',
    host: 'Chủ nhà',
    experiences: 'Trải nghiệm',
  },
  sections: {
    why: 'Vì sao nên chọn',
    rooms: 'Hạng phòng',
    includes: 'Phòng đã gồm',
    dining: 'Ăn uống',
    pools: 'Hồ bơi, bãi biển và vui chơi',
    location: 'Vị trí và khoảng cách',
    policies: 'Chính sách lưu trú',
    meeting: 'Hội nghị và sự kiện',
    suitable: 'Phù hợp cho',
    homestay: 'Ở cùng chủ nhà',
  },
  notes: {
    cancellationFallback: 'Theo từng mùa và từng đợt. Minh Việt ghi rõ điều kiện hủy, đổi trong báo giá trước khi khách đặt cọc.',
    childFallback: 'Mức phụ thu cho trẻ em Minh Việt báo kèm giá.',
    policyFooter: 'Chính sách có thể thay đổi theo mùa. Minh Việt xác nhận lại khi gửi báo giá.',
    meetingFooter: 'Đoàn doanh nghiệp xem thêm dịch vụ MICE của Minh Việt.',
    roomsFooter: 'Minh Việt báo giá theo ngày ở, số phòng và tuổi trẻ em, kèm giá đoàn cho doanh nghiệp.',
  },
  filters: {
    title: 'Lọc nơi ở',
    propertyType: 'Loại hình',
    stars: 'Hạng sao',
    starsUnverified: 'Chưa xác minh hạng sao',
    suitableFor: 'Phù hợp cho',
    available: 'Có sẵn',
    reset: 'Bỏ lọc',
    empty: 'Chưa có nơi ở khớp bộ lọc. Bỏ bớt lựa chọn, hoặc nhắn Minh Việt để được gợi ý.',
    matching: 'nơi ở phù hợp bộ lọc',
    facetBeach: 'Bãi biển riêng / sát biển',
    facetPool: 'Hồ bơi',
    facetMeeting: 'Hội trường từ 200 khách',
    facetKids: 'Câu lạc bộ trẻ em',
    facetAirport: 'Đưa đón sân bay',
  },
  quoteForm: {
    title: 'Thông tin lưu trú (không bắt buộc)',
    checkIn: 'Ngày nhận phòng',
    checkOut: 'Ngày trả phòng',
    rooms: 'Số phòng',
    adults: 'Người lớn',
    children: 'Trẻ em',
    childAges: 'Tuổi các bé',
    childAgesPlaceholder: 'Ví dụ: 5 và 8 tuổi',
  },
}

export const hotelSpecSectionLabels: Record<keyof HotelSpecContent, string> = {
  tiles: 'Nhãn 8 ô thông số nhanh',
  sections: 'Tiêu đề các mục trên trang chi tiết',
  notes: 'Câu ghi chú (hủy phòng, trẻ em, cuối mục)',
  filters: 'Bộ lọc trên trang /hotels',
  quoteForm: 'Ô lưu trú trong form Nhận báo giá (ngày, phòng, khách)',
}
