/**
 * Every visa Minh Việt handles, for the "Tất cả visa" catalogue on /visa.
 *
 * Source: the service list Minh Việt works with (received 29/11/2026).
 * Only customer-facing facts are kept here: visa type, stay/validity,
 * expected processing time and where to apply. Supplier prices and the
 * supplier's name are internal and must never be added to this file:
 * the page sells through "Nhận báo giá".
 *
 * Processing times are estimates; the consulate decides. This is the
 * fallback copy: once the `visa_catalog_entries` table has rows, the page
 * reads Admin → Danh mục visa instead (lib/visa/visa-catalog-repository.ts).
 */

export type VisaCatalogRegion = 'dong-a' | 'dong-nam-a-nam-a' | 'chau-au' | 'chau-my' | 'chau-dai-duong' | 'trung-dong' | 'chau-phi'

export const visaCatalogRegions: { id: VisaCatalogRegion; label: string }[] = [
  { id: 'dong-a', label: 'Đông Á' },
  { id: 'chau-au', label: 'Châu Âu' },
  { id: 'chau-my', label: 'Châu Mỹ' },
  { id: 'chau-dai-duong', label: 'Úc & New Zealand' },
  { id: 'trung-dong', label: 'Trung Đông' },
  { id: 'dong-nam-a-nam-a', label: 'Nam Á & Đông Nam Á' },
  { id: 'chau-phi', label: 'Châu Phi' },
]

export type VisaCatalogService = {
  name: string
  /** Stay and validity as stated for this visa type. */
  stay?: string
}

export type VisaCatalogCountry = {
  id: string
  country: string
  region: VisaCatalogRegion
  /** Expected processing time for the usual case. */
  processing?: string
  /** Where/how to apply, e.g. fingerprints or interview in person. */
  apply?: string
  services: VisaCatalogService[]
  image?: { src: string; alt: string }
  isEvisa?: boolean
}

export const visaCatalog: VisaCatalogCountry[] = [
  {
    id: 'han-quoc',
    country: 'Hàn Quốc',
    region: 'dong-a',
    processing: 'Khoảng 8 ngày làm việc, có gói nhanh',
    apply: 'Hồ sơ khu vực từ Quảng Trị trở ra nộp tại Hà Nội',
    image: { src: '/tour-korea.webp', alt: 'Cung điện cổ mùa lá đỏ ở Seoul' },
    services: [
      { name: 'Visa du lịch C-3-9', stay: 'Lưu trú tối đa 30 ngày, hạn 3 tháng, 1 lần' },
      { name: 'Visa nhiều lần C-3-1 / C-3-91 (5 năm, 10 năm)', stay: 'Lưu trú tối đa 30 ngày mỗi lần' },
    ],
  },
  {
    id: 'nhat-ban',
    country: 'Nhật Bản',
    region: 'dong-a',
    processing: 'Khoảng 10 ngày làm việc (Hà Nội)',
    apply: 'Hồ sơ khu vực từ Hà Tĩnh trở ra nộp tại Hà Nội',
    image: { src: '/images/visa/kyoto-torii.webp', alt: 'Cổng torii đỏ ở Kyoto, Nhật Bản' },
    services: [
      { name: 'Visa du lịch 1 lần', stay: 'Lưu trú tối đa 15 ngày, hạn 3 tháng' },
      { name: 'Visa du lịch nhiều lần 1 năm, 3 năm, 5 năm', stay: 'Lưu trú tối đa 15 ngày mỗi lần' },
    ],
  },
  {
    id: 'trung-quoc',
    country: 'Trung Quốc',
    region: 'dong-a',
    processing: 'Khoảng 12 đến 15 ngày làm việc, có gói nhanh',
    apply: 'Khách lăn tay trực tiếp tại trung tâm thị thực',
    services: [
      { name: 'Visa du lịch (L)', stay: 'Lưu trú 15 hoặc 30 ngày, hạn 3 tháng, 1 lần' },
      { name: 'Visa du lịch cho người quốc tịch Mỹ, Canada', stay: 'Hạn visa 5 đến 10 năm tùy lãnh sự' },
      { name: 'Visa công tác (M): 3 tháng 1 lần, 2 lần; 6 tháng, 1 năm, 5 năm nhiều lần', stay: 'Lưu trú 15 đến 90 ngày mỗi lần' },
      { name: 'Visa thăm thân Q1, Q2 (3 tháng, 6 tháng, 1 năm)', stay: 'Q2 lưu trú đến 180 ngày (1 lần) hoặc 30 ngày (nhiều lần)' },
      { name: 'Visa du học, visa kết hôn (S2), visa thuyền viên (C)' },
    ],
  },
  {
    id: 'dai-loan',
    country: 'Đài Loan',
    region: 'dong-a',
    processing: '5 ngày làm việc, có gói khẩn 3 ngày',
    apply: 'Hồ sơ khu vực từ Huế trở ra nộp tại Hà Nội',
    services: [
      { name: 'Visa du lịch', stay: 'Lưu trú tối đa 14 ngày, hạn 3 tháng, 1 lần' },
      { name: 'Visa công tác' },
      { name: 'E-visa Đài Loan', stay: 'Lưu trú tối đa 14 ngày, hạn 3 tháng, nhiều lần' },
    ],
  },
  {
    id: 'schengen',
    country: 'Châu Âu (Schengen, 29 nước)',
    region: 'chau-au',
    processing: '2 đến 3 tuần',
    apply: 'Lăn tay tại TP.HCM hoặc Hà Nội',
    image: { src: '/tour-europe.webp', alt: 'Làng ven hồ dưới chân núi tuyết ở châu Âu' },
    services: [
      { name: 'Visa Schengen ngắn hạn: du lịch, công tác, thăm thân', stay: 'Thời hạn theo mục đích và lịch trình; hồ sơ tốt có thể được cấp nhiều lần' },
    ],
  },
  {
    id: 'my',
    country: 'Hoa Kỳ',
    region: 'chau-my',
    processing: 'Trả visa 4 đến 5 ngày làm việc sau phỏng vấn',
    apply: 'Phỏng vấn tại Hà Nội hoặc TP.HCM',
    image: { src: '/dest-usa.webp', alt: 'Tượng Nữ thần Tự do và New York lúc hoàng hôn' },
    services: [
      { name: 'Visa du lịch, công tác B1/B2 lần đầu', stay: 'Mỗi lần lưu trú không quá 6 tháng hoặc theo Hải quan quyết định' },
      { name: 'Gia hạn visa Mỹ', stay: 'Khoảng 8 đến 10 ngày làm việc' },
      { name: 'Gia hạn visa du học Mỹ', stay: 'Khoảng 6 đến 8 ngày làm việc' },
    ],
  },
  {
    id: 'uc',
    country: 'Úc',
    region: 'chau-dai-duong',
    processing: 'Không cố định, thường 2 tuần đến 2 tháng',
    apply: 'Lăn tay tại TP.HCM, Hà Nội hoặc Đà Nẵng',
    image: { src: '/images/visa/sydney.webp', alt: 'Nhà hát Opera Sydney lúc hoàng hôn' },
    services: [
      { name: 'Visa Úc 3 tháng, 6 tháng, 1 năm, 3 năm, 5 năm, 1 lần hoặc nhiều lần', stay: 'Thời hạn tùy hồ sơ và lãnh sự quyết định' },
      { name: 'Visa Úc 10 năm nhiều lần' },
      { name: 'Chuyển visa còn hạn sang hộ chiếu mới' },
    ],
  },
  {
    id: 'anh',
    country: 'Vương quốc Anh',
    region: 'chau-au',
    processing: '3 đến 4 tuần làm việc',
    services: [
      { name: 'Visa Anh 6 tháng', stay: 'Lưu trú tối đa 180 ngày, nhiều lần' },
      { name: 'Visa Anh 2 năm', stay: 'Lưu trú tối đa 180 ngày mỗi lần, nhiều lần' },
    ],
  },
  {
    id: 'canada',
    country: 'Canada',
    region: 'chau-my',
    processing: 'Từ khoảng 85 ngày làm việc',
    services: [{ name: 'Visa Canada 3 tháng, 6 tháng, 3 năm, 5 năm, 10 năm', stay: 'Hạn đến 10 năm, mỗi lần lưu trú không quá 6 tháng' }],
  },
  {
    id: 'dubai',
    country: 'Dubai (UAE)',
    region: 'trung-dong',
    processing: '5 đến 7 ngày làm việc',
    services: [
      { name: 'Visa du lịch 30 ngày', stay: 'Hạn 2 tháng, lưu trú 30 ngày, 1 lần' },
      { name: 'Visa du lịch 60 ngày, 1 lần hoặc nhiều lần', stay: 'Hạn 2 tháng, lưu trú 60 ngày' },
      { name: 'Gia hạn visa Dubai 30 ngày', stay: 'Chỉ gia hạn được tại đơn vị đã làm visa' },
    ],
  },
  {
    id: 'hong-kong',
    country: 'Hồng Kông',
    region: 'dong-a',
    processing: '1 đến 2 tháng',
    isEvisa: true,
    services: [{ name: 'E-visa du lịch', stay: 'Lưu trú tối đa 7 ngày, hạn 3 tháng' }],
  },
  {
    id: 'macau',
    country: 'Ma Cao',
    region: 'dong-a',
    processing: 'Khoảng 4 tuần làm việc',
    services: [{ name: 'Visa du lịch', stay: 'Lưu trú tối đa 14 ngày, hạn 3 tháng, 1 lần' }],
  },
  {
    id: 'nga',
    country: 'Nga',
    region: 'chau-au',
    processing: 'E-visa 4 đến 8 ngày làm việc',
    services: [
      { name: 'E-visa Nga', stay: 'Thời hạn 120 ngày, lưu trú tối đa 30 ngày, 1 lần' },
      { name: 'Visa Nga loại dán', stay: 'Lưu trú tối đa 1 tháng, 1 lần' },
    ],
  },
  {
    id: 'tho-nhi-ky',
    country: 'Thổ Nhĩ Kỳ',
    region: 'chau-au',
    processing: '1 đến 2 ngày làm việc',
    isEvisa: true,
    services: [{ name: 'E-visa du lịch', stay: 'Hạn 6 tháng, 1 lần, lưu trú tối đa 30 ngày' }],
  },
  {
    id: 'armenia',
    country: 'Armenia',
    region: 'chau-au',
    processing: '3 đến 5 ngày làm việc',
    services: [{ name: 'Visa du lịch', stay: 'Hạn 90 ngày, 1 lần, lưu trú tối đa 21 ngày' }],
  },
  {
    id: 'brazil',
    country: 'Brazil',
    region: 'chau-my',
    processing: '7 đến 15 ngày làm việc',
    services: [{ name: 'Visa du lịch, visa công tác' }],
  },
  {
    id: 'new-zealand',
    country: 'New Zealand',
    region: 'chau-dai-duong',
    processing: '2 đến 4 tuần làm việc',
    services: [{ name: 'Visa du lịch, công tác, thăm thân', stay: 'Thời hạn tùy hồ sơ và quyết định của lãnh sự' }],
  },
  {
    id: 'papua-new-guinea',
    country: 'Papua New Guinea',
    region: 'chau-dai-duong',
    processing: 'Khoảng 3 tuần làm việc',
    isEvisa: true,
    services: [{ name: 'E-visa du lịch, công tác', stay: 'Hạn 6 tháng, 1 lần, lưu trú tối đa 60 ngày' }],
  },
  {
    id: 'a-rap-xe-ut',
    country: 'Ả Rập Xê Út',
    region: 'trung-dong',
    processing: '1 đến 3 ngày làm việc',
    services: [{ name: 'Visa du lịch, visa thương mại 90 ngày', stay: 'Hạn visa 1 năm, lưu trú 90 ngày' }],
  },
  {
    id: 'qatar',
    country: 'Qatar',
    region: 'trung-dong',
    processing: '7 đến 10 ngày làm việc',
    services: [{ name: 'Visa du lịch 30 ngày', stay: 'Nhập cảnh 1 lần, lưu trú 30 ngày' }],
  },
  {
    id: 'oman',
    country: 'Oman',
    region: 'trung-dong',
    processing: '3 đến 5 ngày làm việc',
    services: [
      { name: 'Visa du lịch 30 ngày', stay: 'Hạn 3 tháng, lưu trú 30 ngày, 1 lần' },
      { name: 'Gia hạn visa Oman 30 ngày', stay: 'Chỉ gia hạn được tại đơn vị đã làm visa' },
    ],
  },
  {
    id: 'bahrain',
    country: 'Bahrain',
    region: 'trung-dong',
    processing: '5 đến 6 ngày làm việc',
    services: [{ name: 'Visa du lịch', stay: 'Hạn 3 tháng, lưu trú tối đa 14 ngày, 1 lần' }],
  },
  {
    id: 'an-do',
    country: 'Ấn Độ',
    region: 'dong-nam-a-nam-a',
    processing: 'E-visa khoảng 4 ngày làm việc',
    services: [
      { name: 'E-visa du lịch 1 tháng (2 lần)', stay: 'Lưu trú 30 ngày' },
      { name: 'E-visa du lịch 1 năm, 5 năm nhiều lần', stay: 'Lưu trú đến 180 ngày' },
      { name: 'E-visa công tác 1 năm nhiều lần; visa công tác loại dán' },
    ],
  },
  {
    id: 'pakistan',
    country: 'Pakistan',
    region: 'dong-nam-a-nam-a',
    processing: '3 đến 7 ngày làm việc',
    isEvisa: true,
    services: [{ name: 'E-visa du lịch 90 ngày', stay: 'Hạn 3 tháng, nhiều lần' }],
  },
  {
    id: 'sri-lanka',
    country: 'Sri Lanka',
    region: 'dong-nam-a-nam-a',
    processing: '5 đến 8 ngày làm việc',
    isEvisa: true,
    services: [{ name: 'E-visa du lịch', stay: 'Hạn 6 tháng, 1 lần, lưu trú tối đa 30 ngày' }],
  },
  {
    id: 'bangladesh',
    country: 'Bangladesh',
    region: 'dong-nam-a-nam-a',
    processing: 'Khoảng 4 tuần',
    services: [{ name: 'Visa công tác' }],
  },
  {
    id: 'philippines',
    country: 'Philippines',
    region: 'dong-nam-a-nam-a',
    processing: '15 đến 20 ngày làm việc',
    services: [{ name: 'Visa công tác', stay: 'Hạn 90 ngày, 1 lần, lưu trú tối đa 60 ngày' }],
  },
  {
    id: 'campuchia',
    country: 'Campuchia (cho người nước ngoài)',
    region: 'dong-nam-a-nam-a',
    processing: '3 đến 5 ngày làm việc',
    services: [{ name: 'Visa du lịch, công tác, thăm thân cho khách quốc tịch nước ngoài', stay: 'Hạn 30 ngày, 1 lần, lưu trú tối đa 30 ngày' }],
  },
  {
    id: 'ai-cap',
    country: 'Ai Cập',
    region: 'chau-phi',
    processing: '2 đến 3 tuần',
    services: [{ name: 'Visa du lịch' }],
  },
  {
    id: 'ma-roc',
    country: 'Ma Rốc',
    region: 'chau-phi',
    processing: '5 đến 7 ngày làm việc',
    isEvisa: true,
    services: [{ name: 'E-visa du lịch 30 ngày', stay: 'Hạn 3 tháng, 1 lần, lưu trú tối đa 30 ngày' }],
  },
  {
    id: 'kenya',
    country: 'Kenya',
    region: 'chau-phi',
    processing: '5 đến 8 ngày làm việc',
    services: [{ name: 'Visa du lịch', stay: 'Hạn 90 ngày, 1 lần, lưu trú tối đa 30 ngày' }],
  },
  {
    id: 'benin',
    country: 'Benin',
    region: 'chau-phi',
    processing: '3 đến 5 ngày làm việc',
    services: [{ name: 'Visa du lịch 30 ngày (1 lần, nhiều lần), 90 ngày nhiều lần' }],
  },
]

/** Services for foreigners in Vietnam and other support, listed by name only. */
export type VisaSupportService = { title: string; text: string }

export const visaSupportServices: VisaSupportService[] = [
  { title: 'E-visa Việt Nam', text: 'Cho khách, đối tác nước ngoài sang Việt Nam du lịch, công tác.' },
  { title: 'Miễn thị thực 5 năm, thẻ tạm trú', text: 'Cho người nước ngoài có vợ, chồng, con là người Việt Nam hoặc làm việc dài hạn.' },
  { title: 'Gia hạn, visa run', text: 'Hỗ trợ người nước ngoài gia hạn lưu trú hoặc xuất cảnh, nhập cảnh lại.' },
  { title: 'Fast track sân bay', text: 'Đón và hỗ trợ làm thủ tục nhanh tại sân bay cho khách VIP, đoàn doanh nghiệp.' },
]
