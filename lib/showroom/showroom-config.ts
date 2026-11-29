import type { ShowroomKind } from '@/modules/showroom/schemas/showroom.schema'

/** Contact points every "Nhận báo giá" block uses. Same values as PR #7's constants/seo.ts. */
export const SHOWROOM_HOTLINE_DISPLAY = '0934 368 132'
export const SHOWROOM_HOTLINE_TEL = 'tel:0934368132'
export const SHOWROOM_ZALO_URL = 'https://zalo.me/0934368132'
/** Zalo group where Minh Việt posts deals (ưu đãi). */
export const SHOWROOM_ZALO_DEALS_URL = 'https://zalo.me/g/iqjkjm489'

export interface ShowroomKindConfig {
  kind: ShowroomKind
  basePath: '/cruises' | '/hotels'
  /** Breadcrumb + nav label. */
  label: string
  /** Singular noun used in copy: "tàu" / "khách sạn". */
  noun: string
  heroEyebrow: string
  heroTitle: string
  heroDescription: string
  heroImage: string
  seoTitle: string
  seoDescription: string
  roomTypesTitle: string
  itineraryTitle: string
  leadSource: string
  serviceOption: { value: string; label: string }
}

export const SHOWROOM_CONFIG: Record<ShowroomKind, ShowroomKindConfig> = {
  CRUISE: {
    kind: 'CRUISE',
    basePath: '/cruises',
    label: 'Du thuyền',
    noun: 'tàu',
    heroEyebrow: 'Showroom du thuyền',
    heroTitle: 'Các du thuyền Minh Việt cung cấp trên Hạ Long, Lan Hạ, Nha Trang và Phú Quốc',
    heroDescription:
      'Xem từng tàu: cabin, tiện ích và lịch trình. Giá du thuyền thay đổi theo mùa và số khách, nên Minh Việt báo giá riêng cho từng đoàn, thường trong ngày.',
    heroImage: '/images/combo/ha-long-cruise.jpg',
    seoTitle: 'Du thuyền Hạ Long, Lan Hạ, Phú Quốc: Ambassador, Halora | Minh Việt Travel',
    seoDescription:
      'Showroom du thuyền Hạ Long, Lan Hạ, Nha Trang, Phú Quốc: đội tàu Ambassador, Halora (Nova, Zenith, Kairos, Elys), Catba Dream, Panorama. Xem cabin, tiện ích, lịch trình và nhận báo giá theo đoàn từ Minh Việt Travel.',
    roomTypesTitle: 'Hạng cabin',
    itineraryTitle: 'Lịch trình tham khảo',
    leadSource: 'CRUISE_SHOWROOM',
    serviceOption: { value: 'cruises', label: 'Du thuyền' },
  },
  HOTEL: {
    kind: 'HOTEL',
    basePath: '/hotels',
    label: 'Khách sạn',
    noun: 'khách sạn',
    heroEyebrow: 'Showroom khách sạn',
    heroTitle: 'Khách sạn và resort Minh Việt đặt cho khách lẻ và đoàn',
    heroDescription:
      'Xem khách sạn theo từng vùng: hạng phòng, tiện ích, vị trí. Minh Việt báo giá theo ngày ở và số phòng, kèm giá đoàn cho doanh nghiệp.',
    heroImage: '/images/combo/hotel-room.jpg',
    seoTitle: 'Khách sạn, resort Cát Bà, Hạ Long: Flamingo, Vinpearl | Minh Việt Travel',
    seoDescription:
      'Showroom khách sạn và resort theo vùng: Flamingo Cát Bà, Vinpearl Resort & Spa Hạ Long và nhiều nơi khác. Xem hạng phòng, tiện ích và nhận báo giá phòng lẻ, giá đoàn từ Minh Việt Travel.',
    roomTypesTitle: 'Hạng phòng',
    itineraryTitle: 'Điểm nổi bật',
    leadSource: 'HOTEL_SHOWROOM',
    serviceOption: { value: 'hotels', label: 'Khách sạn' },
  },
}
