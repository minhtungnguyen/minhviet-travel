import { z } from 'zod'

/**
 * "Tour đến nơi này" under every Tin tức article (owner 22/12/2026): a reader
 * of a story about a place sees Minh Việt's own tours to that place. Which
 * tours appear is worked out from the article's text (lib/related-tours/match.ts);
 * the words, the switch and the extra place names are edited in Admin → Nội
 * dung trang → "Tour theo địa danh dưới bài viết".
 */

export const RELATED_TOURS_CMS_KEY = 'tour-theo-bai-viet'

/** Replaced by the place(s) of the article, e.g. "Măng Đen". */
export const PLACE_TOKEN = '{dia-danh}'

const text = (max: number) => z.string().trim().min(1).max(max)

export const relatedToursContentSchema = z.object({
  block: z.object({
    /** Tắt thì khối ẩn trên mọi bài. */
    enabled: z.boolean(),
    eyebrow: text(40),
    /** {dia-danh} = tên nơi bài viết nói tới. */
    title: text(90),
    intro: z.string().trim().max(240),
    /** Số thẻ tối đa, tính cả ô thiết kế riêng (1–3). */
    limit: z.number().int().min(1).max(3),
  }),
  customCard: z.object({
    enabled: z.boolean(),
    title: text(90),
    text: z.string().trim().max(240),
    button: text(40),
    href: z.string().trim().max(200).regex(/^\/(?!\/)/, 'Đường dẫn phải bắt đầu bằng /'),
  }),
  places: z.object({
    /** Nơi Minh Việt chưa có tour đăng sẵn nhưng nhận thiết kế: bài viết về nơi này hiện ô thiết kế riêng. */
    extra: z.array(text(60)).max(200),
  }),
})
export type RelatedToursContent = z.infer<typeof relatedToursContentSchema>

export const relatedToursSectionLabels: Record<keyof RelatedToursContent, string> = {
  block: 'Khối tour dưới bài viết ({dia-danh} = tên nơi bài nói tới)',
  customCard: 'Ô "Thiết kế tour riêng"',
  places: 'Địa danh chưa có tour đăng sẵn (hiện ô thiết kế riêng)',
}

export const relatedToursContentSeed: RelatedToursContent = {
  block: {
    enabled: true,
    eyebrow: 'Gợi ý hành trình',
    title: 'Tour đến {dia-danh}',
    intro: 'Đọc xong muốn đi ngay? Xem các hành trình của Minh Việt Travel đến nơi này.',
    limit: 3,
  },
  customCard: {
    enabled: true,
    title: 'Thiết kế tour riêng đến {dia-danh}',
    text: 'Cho gia đình, nhóm bạn hoặc doanh nghiệp: chọn ngày đi, số khách và ngân sách, Minh Việt Travel lên lịch trình theo yêu cầu.',
    button: 'Gửi yêu cầu',
    href: '/contact#form-tu-van',
  },
  places: {
    extra: [
      'Đà Lạt', 'Nha Trang', 'Quy Nhơn', 'Phú Yên', 'Phan Thiết', 'Mũi Né', 'Côn Đảo', 'Cần Thơ', 'Cà Mau', 'Tây Ninh', 'Vũng Tàu', 'Buôn Ma Thuột', 'Pleiku', 'Kon Tum', 'Măng Đen',
      'Mộc Châu', 'Mai Châu', 'Tam Đảo', 'Yên Tử', 'Hạ Long', 'Lan Hạ', 'Cát Bà', 'Cô Tô', 'Đồ Sơn', 'Sầm Sơn', 'Cửa Lò', 'Mù Cang Chải', 'Điện Biên',
      'Thượng Hải', 'Bắc Kinh', 'Hàng Châu', 'Tô Châu', 'Trương Gia Giới', 'Phượng Hoàng Cổ Trấn', 'Lệ Giang', 'Côn Minh', 'Thành Đô', 'Cửu Trại Câu', 'Tây An', 'Quế Lâm', 'Tây Tạng', 'Ma Cao',
      'Thái Lan', 'Bangkok', 'Pattaya', 'Phuket', 'Chiang Mai', 'Bali', 'Indonesia', 'Philippines', 'Campuchia', 'Lào', 'Busan', 'Jeju', 'Hokkaido', 'Kyoto', 'Okinawa', 'Ấn Độ', 'Bhutan', 'Nepal', 'Dubai', 'Thổ Nhĩ Kỳ', 'Ai Cập', 'Nga', 'Pháp', 'Thụy Sĩ', 'Ý', 'Đức', 'Anh', 'Úc', 'New Zealand', 'Canada', 'Maldives', 'Mông Cổ',
    ],
  },
}
