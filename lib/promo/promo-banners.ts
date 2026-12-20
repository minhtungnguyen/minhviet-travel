import { z } from 'zod'

/**
 * Ad banners placed on the site from Admin → Banner quảng cáo.
 * Like the poster frames in a shopping mall: the frames (placements) are
 * built into the walls once, and staff swap the posters in and out,
 * each with its own run dates, without calling the builder.
 */

export const PROMO_PLACEMENTS = [
  'HOME_TOP',
  'HOME_MIDDLE',
  'SERVICE_TOP',
  'NEWS_SIDEBAR',
  'ARTICLE_INLINE',
  'ABOVE_FOOTER',
  'POPUP',
  'FAQ_SIDE_LEFT',
  'FAQ_SIDE_RIGHT',
] as const

export type PromoPlacement = (typeof PROMO_PLACEMENTS)[number]

type PlacementInfo = {
  label: string
  where: string
  /** Recommended export size, shown in the admin form. */
  desktopSize: string
  mobileSize: string
  /** CSS aspect ratios used to reserve space (no layout shift). */
  desktopAspect: string
  mobileAspect: string
  /** Whether target_paths applies to this placement. */
  pageTargeting: boolean
  /** Tall side banner shown whole (no cropping), desktop only. */
  vertical?: boolean
}

export const PLACEMENT_INFO: Record<PromoPlacement, PlacementInfo> = {
  HOME_TOP: {
    label: 'Trang chủ: dải banner 1',
    where: 'Dưới khối Dịch vụ cốt lõi',
    desktopSize: '1920 × 480 px',
    mobileSize: '1080 × 720 px',
    desktopAspect: '4 / 1',
    mobileAspect: '3 / 2',
    pageTargeting: false,
  },
  HOME_MIDDLE: {
    label: 'Trang chủ: dải banner 2',
    where: 'Giữa trang, sau khối Điểm đến',
    desktopSize: '1920 × 480 px',
    mobileSize: '1080 × 720 px',
    desktopAspect: '4 / 1',
    mobileAspect: '3 / 2',
    pageTargeting: false,
  },
  SERVICE_TOP: {
    label: 'Đầu các trang dịch vụ',
    where: 'Ngay dưới ảnh bìa của Visa, Bảo hiểm, Vé máy bay, Du thuyền, Khách sạn, Vé vui chơi, Combo, Tour, MICE, Ưu đãi',
    desktopSize: '1920 × 400 px',
    mobileSize: '1080 × 720 px',
    desktopAspect: '24 / 5',
    mobileAspect: '3 / 2',
    pageTargeting: true,
  },
  NEWS_SIDEBAR: {
    label: 'Tin tức: cột bên phải',
    where: 'Cột bên trong trang bài viết (máy tính)',
    desktopSize: '600 × 750 px',
    mobileSize: '600 × 750 px',
    desktopAspect: '4 / 5',
    mobileAspect: '4 / 5',
    pageTargeting: false,
  },
  ARTICLE_INLINE: {
    label: 'Tin tức: trong bài',
    where: 'Cuối nội dung bài viết, trước phần tác giả',
    desktopSize: '1200 × 400 px',
    mobileSize: '1080 × 720 px',
    desktopAspect: '3 / 1',
    mobileAspect: '3 / 2',
    pageTargeting: false,
  },
  ABOVE_FOOTER: {
    label: 'Trên chân trang',
    where: 'Dải trên chân trang ở mọi trang (trừ trang đặt vé, đăng nhập)',
    desktopSize: '1920 × 400 px',
    mobileSize: '1080 × 720 px',
    desktopAspect: '24 / 5',
    mobileAspect: '3 / 2',
    pageTargeting: true,
  },
  POPUP: {
    label: 'Cửa sổ bật lên',
    where: 'Hiện sau vài giây, mỗi khách thấy tối đa 1 lần/ngày',
    desktopSize: '1080 × 1350 px',
    mobileSize: '1080 × 1350 px',
    desktopAspect: '4 / 5',
    mobileAspect: '4 / 5',
    pageTargeting: true,
  },
  FAQ_SIDE_LEFT: {
    label: 'Cột dọc bên trái mục Hỏi đáp',
    where:
      'Khoảng trống bên trái khối Hỏi đáp của Visa, Bảo hiểm, Vé máy bay, Tour ghép, Thuê xe, Tour doanh nghiệp, Tour gia đình, Team building. Chỉ hiện trên màn hình rộng từ 1280px, đi theo khi cuộn trong phạm vi khối Hỏi đáp',
    desktopSize: '600 × 1200 px (ảnh dọc, tỷ lệ 1:2 hoặc 9:16, hiển thị không cắt)',
    mobileSize: 'Không dùng (ẩn trên điện thoại và máy tính bảng)',
    desktopAspect: '1 / 2',
    mobileAspect: '1 / 2',
    pageTargeting: true,
    vertical: true,
  },
  FAQ_SIDE_RIGHT: {
    label: 'Cột dọc bên phải mục Hỏi đáp',
    where:
      'Khoảng trống bên phải khối Hỏi đáp của các trang như cột trái, thêm MICE và Tour thiết kế. Chỉ hiện trên màn hình rộng từ 1280px, đi theo khi cuộn trong phạm vi khối Hỏi đáp',
    desktopSize: '600 × 1200 px (ảnh dọc, tỷ lệ 1:2 hoặc 9:16, hiển thị không cắt)',
    mobileSize: 'Không dùng (ẩn trên điện thoại và máy tính bảng)',
    desktopAspect: '1 / 2',
    mobileAspect: '1 / 2',
    pageTargeting: true,
    vertical: true,
  },
}

/** Pages a banner can be limited to (path prefixes). */
export const TARGETABLE_PAGES: { path: string; label: string }[] = [
  { path: '/', label: 'Trang chủ' },
  { path: '/visa', label: 'Visa' },
  { path: '/insurance', label: 'Bảo hiểm' },
  { path: '/ve-may-bay', label: 'Vé máy bay' },
  { path: '/cruises', label: 'Du thuyền' },
  { path: '/hotels', label: 'Khách sạn' },
  { path: '/ve-vui-choi', label: 'Vé vui chơi' },
  { path: '/combo', label: 'Combo' },
  { path: '/tours', label: 'Tour' },
  { path: '/tour-thiet-ke', label: 'Tour thiết kế' },
  { path: '/tour-ghep-quoc-te', label: 'Tour ghép quốc tế' },
  { path: '/tour-ghep-trong-nuoc', label: 'Tour ghép trong nước' },
  { path: '/tour-doanh-nghiep', label: 'Tour doanh nghiệp' },
  { path: '/tour-hoc-sinh-sinh-vien', label: 'Tour học sinh, sinh viên' },
  { path: '/tour-gia-dinh', label: 'Tour gia đình' },
  { path: '/team-building', label: 'Team building' },
  { path: '/car-rental', label: 'Thuê xe' },
  { path: '/mice', label: 'MICE' },
  { path: '/uu-dai', label: 'Ưu đãi' },
  { path: '/tin-tuc', label: 'Tin tức' },
  { path: '/about', label: 'Giới thiệu' },
  { path: '/contact', label: 'Liên hệ' },
]

/** Pages where site-wide banners (above footer, popup) never show: checkout and account flows. */
export const NO_SITEWIDE_BANNER_PREFIXES = [
  '/admin',
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/auth',
  '/ve-may-bay/dat-ve',
  '/ve-may-bay/thanh-toan',
  '/ve-may-bay/thanh-cong',
  '/ve-may-bay/that-bai',
  '/ve-vui-choi/dat-doan',
  '/ve-vui-choi/ket-qua',
]

/** What the public site needs to draw a banner. */
export type PromoBanner = {
  id: string
  placement: PromoPlacement
  imageDesktop: string
  imageMobile: string | null
  alt: string
  linkUrl: string
  openInNewTab: boolean
  isSponsored: boolean
  sponsorName: string | null
  /** Neutral corner label for unpaid placements, e.g. "Thông tin hữu ích". Ignored when sponsored. */
  badgeLabel: string | null
  utmSource: string | null
  utmMedium: string | null
  utmCampaign: string | null
  targetPaths: string[]
  startsAt: string | null
  endsAt: string | null
  position: number
}

export type PromoBannerRow = {
  id: string
  placement: PromoPlacement
  image_desktop: string
  image_mobile: string | null
  alt: string
  link_url: string
  open_in_new_tab: boolean
  is_sponsored: boolean
  sponsor_name: string | null
  badge_label: string | null
  utm_source: string | null
  utm_medium: string | null
  utm_campaign: string | null
  target_paths: string[] | null
  starts_at: string | null
  ends_at: string | null
  position: number
}

export const PUBLIC_BANNER_COLUMNS =
  'id, placement, image_desktop, image_mobile, alt, link_url, open_in_new_tab, is_sponsored, sponsor_name, badge_label, utm_source, utm_medium, utm_campaign, target_paths, starts_at, ends_at, position'

export function rowToBanner(row: PromoBannerRow): PromoBanner {
  return {
    id: row.id,
    placement: row.placement,
    imageDesktop: row.image_desktop,
    imageMobile: row.image_mobile || null,
    alt: row.alt,
    linkUrl: row.link_url,
    openInNewTab: row.open_in_new_tab,
    isSponsored: row.is_sponsored,
    sponsorName: row.sponsor_name || null,
    badgeLabel: row.badge_label || null,
    utmSource: row.utm_source || null,
    utmMedium: row.utm_medium || null,
    utmCampaign: row.utm_campaign || null,
    targetPaths: row.target_paths ?? [],
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    position: row.position,
  }
}

/** Inside its run dates at `now`. The DB already filters, but pages are cached for minutes. */
export function isRunning(banner: Pick<PromoBanner, 'startsAt' | 'endsAt'>, now: Date = new Date()): boolean {
  const t = now.getTime()
  if (banner.startsAt && new Date(banner.startsAt).getTime() > t) return false
  if (banner.endsAt && new Date(banner.endsAt).getTime() <= t) return false
  return true
}

/** '/' matches only the homepage; '/visa' matches '/visa' and '/visa/...'. */
export function pathMatches(prefix: string, path: string): boolean {
  if (prefix === '/') return path === '/'
  const p = prefix.replace(/\/+$/, '')
  return path === p || path.startsWith(`${p}/`)
}

export function matchesPath(banner: Pick<PromoBanner, 'targetPaths'>, path: string | null | undefined): boolean {
  if (banner.targetPaths.length === 0) return true
  if (!path) return false
  return banner.targetPaths.some((prefix) => pathMatches(prefix, path))
}

export function isSitewideExcluded(path: string): boolean {
  return NO_SITEWIDE_BANNER_PREFIXES.some((prefix) => pathMatches(prefix, path))
}

export const isExternalLink = (url: string) => /^https?:\/\//i.test(url)

/** External links get the UTM tags; internal links stay clean so site analytics keep one session. */
export function bannerHref(banner: Pick<PromoBanner, 'linkUrl' | 'utmSource' | 'utmMedium' | 'utmCampaign'>): string {
  if (!isExternalLink(banner.linkUrl)) return banner.linkUrl
  const utm: [string, string | null][] = [
    ['utm_source', banner.utmSource],
    ['utm_medium', banner.utmMedium],
    ['utm_campaign', banner.utmCampaign],
  ]
  if (!utm.some(([, v]) => v)) return banner.linkUrl
  try {
    const url = new URL(banner.linkUrl)
    for (const [key, value] of utm) if (value && !url.searchParams.has(key)) url.searchParams.set(key, value)
    return url.toString()
  } catch {
    return banner.linkUrl
  }
}

/** rel for the banner link: sponsored placements are marked for search engines. */
export function bannerRel(banner: Pick<PromoBanner, 'isSponsored' | 'linkUrl' | 'openInNewTab'>): string | undefined {
  const rel: string[] = []
  if (banner.isSponsored) rel.push('sponsored')
  if (banner.openInNewTab || isExternalLink(banner.linkUrl)) rel.push('noopener')
  return rel.length ? rel.join(' ') : undefined
}

export function selectBanners(banners: PromoBanner[], placement: PromoPlacement, path?: string | null, now?: Date): PromoBanner[] {
  return banners
    .filter((b) => b.placement === placement && isRunning(b, now) && matchesPath(b, path))
    .sort((a, b) => a.position - b.position)
}

// Admin input -------------------------------------------------------------------

const optionalText = z
  .string()
  .trim()
  .max(200)
  .optional()
  .transform((v) => (v ? v : null))

const imagePath = z
  .string()
  .trim()
  .regex(/^(\/|https?:\/\/)/, 'Ảnh phải là đường dẫn bắt đầu bằng / hoặc https://')

const dateTime = z
  .string()
  .trim()
  .optional()
  .transform((v, ctx) => {
    if (!v) return null
    const d = new Date(v)
    if (Number.isNaN(d.getTime())) {
      ctx.addIssue({ code: 'custom', message: 'Ngày giờ không hợp lệ.' })
      return z.NEVER
    }
    return d.toISOString()
  })

export const promoBannerInputSchema = z
  .object({
    placement: z.enum(PROMO_PLACEMENTS),
    name: z.string().trim().min(1, 'Đặt tên để dễ tìm trong danh sách.').max(120),
    imageDesktop: imagePath,
    imageMobile: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? v : null))
      .refine((v) => v === null || /^(\/|https?:\/\/)/.test(v), 'Ảnh phải là đường dẫn bắt đầu bằng / hoặc https://'),
    alt: z.string().trim().min(3, 'Mô tả ngắn nội dung banner (cho Google và người khiếm thị).').max(200),
    linkUrl: z
      .string()
      .trim()
      .regex(/^(\/|https?:\/\/)/, 'Đường dẫn phải bắt đầu bằng / (trang trong web) hoặc https:// (trang ngoài).'),
    openInNewTab: z.boolean().default(false),
    isSponsored: z.boolean().default(false),
    sponsorName: optionalText,
    badgeLabel: z
      .string()
      .trim()
      .max(40, 'Nhãn tối đa 40 ký tự.')
      .optional()
      .transform((v) => (v ? v : null)),
    utmSource: optionalText,
    utmMedium: optionalText,
    utmCampaign: optionalText,
    targetPaths: z.array(z.string().regex(/^\//)).max(30).default([]),
    startsAt: dateTime,
    endsAt: dateTime,
    position: z.coerce.number().int().min(0).max(999).default(0),
    isActive: z.boolean().default(true),
  })
  .superRefine((v, ctx) => {
    if (v.startsAt && v.endsAt && new Date(v.endsAt) <= new Date(v.startsAt)) {
      ctx.addIssue({ code: 'custom', path: ['endsAt'], message: 'Ngày kết thúc phải sau ngày bắt đầu.' })
    }
  })

export type PromoBannerInput = z.input<typeof promoBannerInputSchema>
export type PromoBannerValues = z.output<typeof promoBannerInputSchema>

/** Admin list status. */
export function bannerStatus(b: { isActive: boolean; startsAt: string | null; endsAt: string | null }, now = new Date()) {
  if (!b.isActive) return { key: 'off', label: 'Đang tắt' } as const
  if (b.startsAt && new Date(b.startsAt) > now) return { key: 'scheduled', label: 'Sắp chạy' } as const
  if (b.endsAt && new Date(b.endsAt) <= now) return { key: 'ended', label: 'Đã hết hạn' } as const
  return { key: 'live', label: 'Đang chạy' } as const
}

export function clickRate(views: number, clicks: number): string {
  if (views <= 0) return '–'
  return `${((clicks / views) * 100).toFixed(1).replace('.', ',')}%`
}
