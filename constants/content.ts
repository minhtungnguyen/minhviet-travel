import { SITE_URL } from '@/constants/seo'

/** Public base path of the Content Hub. */
export const CONTENT_BASE_PATH = '/tin-tuc'
export const CONTENT_HUB_NAME = 'Tin tức & Cẩm nang'

/** Website the Content Hub serves, looked up by domain (no hard-coded website id). */
export const CONTENT_WEBSITE_DOMAIN = new URL(SITE_URL).hostname.replace(/^www\./, '')

export const CONTENT_PAGE_SIZE = 12

/**
 * A category page stays `noindex` (and out of the sitemap) until it has at
 * least this many published articles, so eight near-empty category pages
 * are not crawled as thin content (CONTENT-HUB-AUDIT.md §9.2).
 */
export const MIN_ARTICLES_TO_INDEX_CATEGORY = 3

export type ContentCategoryPreset = {
  slug: string
  /** Child category: slug of its parent. */
  parentSlug?: string
  name: string
  description: string
  /** Cover used when an article has no featured image yet. Existing site asset. */
  fallbackImage: string
}

/**
 * The launch categories (0012) plus Vé vui chơi & Khu giải trí (seed 0062)
 * and the Hải Phòng group (seed 0074). Mirrors those seeds and
 * is used as-is when the database is unreachable (e.g. a Preview deployment
 * without Supabase variables), so /tin-tuc always renders its navigation.
 */
export const CONTENT_CATEGORY_PRESETS: ContentCategoryPreset[] = [
  { slug: 'tin-minh-viet', name: 'Tin tức Minh Việt', description: 'Hoạt động, sự kiện và dấu ấn của Minh Việt Travel.', fallbackImage: '/images/thuc-te/du-xuan-ket-noi-doanh-nghiep.webp' },
  { slug: 'du-lich-viet-nam', name: 'Du lịch Việt Nam', description: 'Kinh nghiệm, điểm đến và lịch trình du lịch trong nước.', fallbackImage: '/images/hero/ninh-binh.jpg' },
  { slug: 'hai-phong', name: 'Hải Phòng', description: 'Tin tức và cẩm nang du lịch Hải Phòng: sự kiện, ẩm thực, Cát Bà và đền chùa.', fallbackImage: '/images/hai-phong/cau-hoang-van-thu-dem.webp' },
  { slug: 'hai-phong-nang-dong', parentSlug: 'hai-phong', name: 'Hải Phòng năng động & đổi mới', description: 'Sự kiện, lễ hội, điểm đến mới và nhịp đổi mới sáng tạo của thành phố cảng.', fallbackImage: '/images/hai-phong/cau-hoang-van-thu-toan-canh.webp' },
  { slug: 'hai-phong-foodtour', parentSlug: 'hai-phong', name: 'Hải Phòng Foodtour', description: 'Món ngon, địa chỉ ăn uống và gợi ý lịch ăn một ngày ở Hải Phòng.', fallbackImage: '/images/hai-phong/banh-da-cua.webp' },
  { slug: 'check-in-cat-ba', parentSlug: 'hai-phong', name: 'Check in Cát Bà', description: 'Cát Bà, vịnh Lan Hạ: góc chụp ảnh đẹp, mùa đi và kinh nghiệm tham quan.', fallbackImage: '/images/hai-phong/vinh-lan-ha.webp' },
  { slug: 'den-chua-phia-tay-hai-phong', parentSlug: 'hai-phong', name: 'Đền chùa phía Tây Hải Phòng', description: 'Côn Sơn, Kiếp Bạc, Văn Miếu Mao Điền và các đền chùa phía Tây thành phố.', fallbackImage: '/images/hai-phong/con-son-tu-tren-cao.webp' },
  { slug: 'du-lich-quoc-te', name: 'Du lịch quốc tế', description: 'Cẩm nang điểm đến và kinh nghiệm du lịch nước ngoài.', fallbackImage: '/tour-tokyo.webp' },
  { slug: 'doanh-nghiep-mice', name: 'Doanh nghiệp & MICE', description: 'Du lịch doanh nghiệp, hội nghị, sự kiện và team building.', fallbackImage: '/images/thuc-te/du-xuan-ket-noi-doanh-nghiep.webp' },
  { slug: 've-may-bay', name: 'Vé máy bay', description: 'Mẹo săn vé, quy định hành lý và kinh nghiệm bay.', fallbackImage: '/images/combo/airplane-window.jpg' },
  { slug: 'khach-san-du-thuyen', name: 'Khách sạn & Du thuyền', description: 'Gợi ý lưu trú và trải nghiệm du thuyền.', fallbackImage: '/images/combo/ha-long-cruise.jpg' },
  { slug: 've-vui-choi', name: 'Vé vui chơi & Khu giải trí', description: 'Kinh nghiệm chọn vé, giờ mở cửa và trải nghiệm tại khu vui chơi, công viên chủ đề.', fallbackImage: '/images/ho-so-nang-luc/dv-vui-choi.webp' },
  { slug: 'visa', name: 'Visa & Xuất nhập cảnh', description: 'Thủ tục visa, hộ chiếu và quy định xuất nhập cảnh.', fallbackImage: '/images/combo/trip-planning.jpg' },
  { slug: 'bao-hiem-du-lich', name: 'Bảo hiểm du lịch', description: 'Kiến thức chọn và sử dụng bảo hiểm du lịch.', fallbackImage: '/images/combo/khach-cong-tac.jpg' },
]

export const DEFAULT_ARTICLE_IMAGE = '/images/hero/ha-long-bay.jpg'

export function categoryPath(slug: string): string {
  return `${CONTENT_BASE_PATH}/${slug}`
}

export function articlePath(slug: string): string {
  return `${CONTENT_BASE_PATH}/${slug}`
}
