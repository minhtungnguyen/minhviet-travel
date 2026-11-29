export const SITE_URL = 'https://www.minhviettravel.com'

export const DEFAULT_LOCALE = 'vi_VN'

export const ORGANIZATION_SAME_AS = [
  'https://www.facebook.com/minhviettravel',
  'https://www.youtube.com/@minhviettravel',
  'https://www.linkedin.com/company/minhviettravel',
] as const

/**
 * Mirrors the values already seeded in lib/cms/content/homepage.seed.ts
 * (`seo.organizationName`, etc.) so pages outside the homepage's CMS seam
 * — e.g. Tour Detail's JSON-LD — describe the same legal entity instead
 * of drifting into a second, slightly different copy.
 */
/** Full legal name with the brand, as confirmed by Minh Việt (2026-11-29). */
export const ORGANIZATION_NAME = 'Công ty Cổ phần Thương mại và Dịch vụ Du lịch Minh Việt (Minh Việt Travel)'
/** Short brand name used as schema.org `name`. */
export const ORGANIZATION_BRAND_NAME = 'Minh Việt Travel'
export const ORGANIZATION_LOGO = '/logo-minhviet.png'
export const ORGANIZATION_PHONE = '+84934368132'
export const ORGANIZATION_EMAIL = 'info@minhviettravel.com'
/**
 * Official office address, confirmed by Minh Việt on 2026-11-29. No
 * "Quận Ngô Quyền": Hải Phòng has had no district level since 07/2025,
 * and writing both old and new units reads to Google as two addresses.
 */
export const ORGANIZATION_ADDRESS = 'Phòng 304, Tầng 3, Tòa nhà VCCI Duyên Hải Bắc Bộ, Số 464 Lạch Tray, Phường Gia Viên, TP. Hải Phòng'
export const ORGANIZATION_STREET_ADDRESS = 'Phòng 304, Tầng 3, Tòa nhà VCCI Duyên Hải Bắc Bộ, Số 464 Lạch Tray, Phường Gia Viên'
export const ORGANIZATION_PHONE_DISPLAY = '0934 368 132'
export const ORGANIZATION_ADDRESS_LOCALITY = 'Hải Phòng'
export const ORGANIZATION_ADDRESS_COUNTRY = 'VN'

/**
 * Official QR channels supplied by Minh Việt (2026-11-29). Each URL is
 * exactly what the printed QR encodes, so a tap on mobile and a scan on
 * desktop land on the same place. The three scan.page links are dynamic
 * QR redirects (office map, Zalo OA, Facebook fanpage).
 */
export const CONNECT_CHANNELS = [
  {
    id: 'zalo-tu-van',
    label: 'Zalo tư vấn',
    description: 'Nhắn trực tiếp chuyên viên',
    href: 'https://zaloapp.com/qr/p/rrqyoptg9pag',
    qr: '/qr/zalo-tu-van.svg',
  },
  {
    id: 'zalo-cong-dong',
    label: 'Nhóm ưu đãi',
    description: 'Cộng đồng Zalo ưu đãi du lịch',
    href: 'https://zaloapp.com/qr/g/iqjkjm489?src=qr',
    qr: '/qr/zalo-cong-dong.svg',
  },
  {
    id: 'zalo-oa',
    label: 'Zalo OA',
    description: 'Trang chính thức trên Zalo',
    href: 'https://scan.page/aQ8dlR',
    qr: '/qr/zalo-oa.svg',
  },
  {
    id: 'fanpage',
    label: 'Fanpage',
    description: 'Facebook Minh Việt Travel',
    href: 'https://scan.page/CfStf3',
    qr: '/qr/fanpage.svg',
  },
  {
    id: 'van-phong',
    label: 'Chỉ đường',
    description: 'Bản đồ tới văn phòng',
    href: 'https://scan.page/bVpP3F',
    qr: '/qr/van-phong.svg',
  },
] as const

export const ORGANIZATION_ZALO_CHAT_URL = CONNECT_CHANNELS[0].href
export const ORGANIZATION_FANPAGE_URL = CONNECT_CHANNELS[3].href
