import type { DealGroup, DealLanding, DealTone, PartnerSegment } from '@/modules/content/schemas/deal.schema'

/** Public base path of the promotions board. The old nav link /deals redirects here. */
export const DEALS_BASE_PATH = '/uu-dai'
/** Content Hub category that holds every promotion article. */
export const DEAL_CATEGORY_SLUG = 'uu-dai'

export const DEAL_HOTLINE_DISPLAY = '0934 368 132'
export const DEAL_HOTLINE_TEL = 'tel:0934368132'
/** Zalo group "Ưu đãi du lịch Minh Việt" (given by Minh Việt Travel, 29/11/2026). Admin → Ưu đãi can change it. */
export const DEAL_ZALO_GROUP_URL = 'https://zalo.me/g/iqjkjm489'
/** Personal Zalo of the booking desk. Only used if the group link is cleared in Admin. */
export const DEAL_ZALO_FALLBACK = 'https://zalo.me/0934368132'

export function dealPath(slug: string): string {
  return `${DEALS_BASE_PATH}/${slug}`
}

export type DealGroupConfig = {
  key: DealGroup
  label: string
  short: string
  description: string
  /** Tailwind classes for the chip and the card ribbon. */
  chip: string
  dot: string
}

/** Order = order of the filter chips. */
export const DEAL_GROUPS: DealGroupConfig[] = [
  { key: 'combo-le-tet', label: 'Combo Hè & Tết', short: 'Combo lễ Tết', description: 'Combo nghỉ dưỡng mùa hè, lễ và Tết.', chip: 'bg-[#fff1e6] text-[#c2410c] ring-[#fdba74]', dot: 'bg-[#f97316]' },
  { key: 'du-thuyen', label: 'Du thuyền', short: 'Du thuyền', description: 'Du thuyền Hạ Long, Lan Hạ và các vịnh.', chip: 'bg-[#e6f7f8] text-[#0f766e] ring-[#5eead4]', dot: 'bg-[#14b8a6]' },
  { key: 've-vui-choi', label: 'Vé vui chơi', short: 'Vé vui chơi', description: 'Vé khu vui chơi, công viên chủ đề, cáp treo.', chip: 'bg-[#fdeef4] text-[#be185d] ring-[#f9a8d4]', dot: 'bg-[#ec4899]' },
  { key: 'doanh-nghiep-mice', label: 'Doanh nghiệp & MICE', short: 'Doanh nghiệp', description: 'Team building, hội nghị, du lịch khen thưởng.', chip: 'bg-[#fbf5e6] text-[#92650f] ring-[#e1bc6e]', dot: 'bg-[#c89a36]' },
  { key: 'early-bird', label: 'Đặt sớm', short: 'Early bird', description: 'Đặt trước để giữ giá tốt và chỗ đẹp.', chip: 'bg-[#eaf4fc] text-[#1d4ed8] ring-[#93c5fd]', dot: 'bg-[#1677d2]' },
  { key: 'last-minute', label: 'Giờ chót', short: 'Last minute', description: 'Chỗ trống phút chót, khởi hành gần.', chip: 'bg-[#fdecec] text-[#b91c1c] ring-[#fca5a5]', dot: 'bg-[#d92d20]' },
  { key: 'nhom-zalo', label: 'Riêng nhóm Zalo', short: 'Nhóm Zalo', description: 'Ưu đãi chỉ gửi cho thành viên nhóm Zalo.', chip: 'bg-[#e8f1ff] text-[#0068ff] ring-[#93b8ff]', dot: 'bg-[#0068ff]' },
  { key: 'khac', label: 'Ưu đãi khác', short: 'Khác', description: 'Các chương trình khác của Minh Việt Travel.', chip: 'bg-slate-100 text-slate-700 ring-slate-300', dot: 'bg-slate-500' },
]

export function dealGroup(key: DealGroup): DealGroupConfig {
  return DEAL_GROUPS.find((g) => g.key === key) ?? DEAL_GROUPS[DEAL_GROUPS.length - 1]
}

export type PartnerSegmentConfig = {
  key: PartnerSegment
  label: string
  /** Chip on the card. */
  chip: string
  dot: string
  /** Thin colour bar on top of the partner card. */
  bar: string
}

/** Order = order of the filter chips in "Ưu đãi từ đối tác". */
export const PARTNER_SEGMENTS: PartnerSegmentConfig[] = [
  { key: 'doanh-nghiep-doan-the', label: 'Doanh nghiệp & đoàn thể', chip: 'bg-[#eef4ff] text-[#1d4ed8] ring-[#bfd3ff]', dot: 'bg-[#1677d2]', bar: 'from-[#1677d2] to-[#38bdf8]' },
  { key: 'khach-le-gia-dinh', label: 'Khách lẻ & gia đình', chip: 'bg-[#e9f8f3] text-[#0f766e] ring-[#a7e3d2]', dot: 'bg-[#14b8a6]', bar: 'from-[#0f9488] to-[#34d399]' },
  { key: 'moi-khach-hang', label: 'Mọi khách hàng', chip: 'bg-[#f5f0ff] text-[#6d28d9] ring-[#d8c8ff]', dot: 'bg-[#8b5cf6]', bar: 'from-[#7c3aed] to-[#c084fc]' },
]

export function partnerSegment(key: PartnerSegment): PartnerSegmentConfig {
  return PARTNER_SEGMENTS.find((s) => s.key === key) ?? PARTNER_SEGMENTS[PARTNER_SEGMENTS.length - 1]
}

/** Badge colours. Bright and warm: this is the "góc khuyến mãi" of the site. */
export const DEAL_TONE_CLASSES: Record<DealTone, { badge: string; glow: string; label: string }> = {
  red: { badge: 'from-[#ff3d2e] to-[#d92d20]', glow: 'shadow-[0_12px_28px_-10px_rgb(217_45_32/0.65)]', label: 'Đỏ' },
  orange: { badge: 'from-[#ff9a3c] to-[#e8630a]', glow: 'shadow-[0_12px_28px_-10px_rgb(232_99_10/0.6)]', label: 'Cam' },
  gold: { badge: 'from-[#f2cf7e] to-[#ba873d]', glow: 'shadow-[0_12px_28px_-10px_rgb(186_135_61/0.6)]', label: 'Vàng' },
  teal: { badge: 'from-[#2dd4bf] to-[#0f9488]', glow: 'shadow-[0_12px_28px_-10px_rgb(15_148_136/0.55)]', label: 'Xanh ngọc' },
  blue: { badge: 'from-[#38bdf8] to-[#1677d2]', glow: 'shadow-[0_12px_28px_-10px_rgb(22_119_210/0.55)]', label: 'Xanh dương' },
}

/** Used when the `uu-dai` category has no landing settings yet (or the database is offline). */
export const DEFAULT_DEAL_LANDING: DealLanding = {
  heroTitle: 'Ưu đãi của Minh Việt Travel',
  heroHighlight: 'săn sớm, đi vui, giá tốt',
  heroSubtitle:
    'Chương trình khuyến mãi do chính Minh Việt Travel xây dựng cùng đối tác: combo nghỉ dưỡng, du thuyền, tour đặt sớm và ưu đãi cho doanh nghiệp. Mỗi ưu đãi ghi rõ hạn chót và điều kiện áp dụng.',
  heroImages: ['/images/combo/phu-quoc-sunset.jpg', '/images/combo/ha-long-cruise.jpg', '/images/combo/gia-dinh.jpg'],
  zaloGroupUrl: DEAL_ZALO_GROUP_URL,
  zaloGroupName: 'Ưu đãi du lịch Minh Việt',
  zaloGroupPitch: 'Vào nhóm Zalo để nhận ưu đãi sớm hơn website, mã giảm giá riêng cho thành viên và suất giờ chót.',
  hotline: DEAL_HOTLINE_DISPLAY,
  ownTitle: 'Ưu đãi tour Minh Việt',
  ownIntro: 'Chương trình do Minh Việt Travel trực tiếp tổ chức và giữ chỗ. Sắp xếp theo hạn chót gần nhất, hết hạn tự chuyển xuống mục Đã kết thúc.',
  partnerTitle: 'Ưu đãi từ đối tác',
  partnerIntro: 'Quyền lợi do đối tác của Minh Việt Travel cung cấp. Mỗi thẻ ghi rõ đối tác, đối tượng áp dụng, thời hạn, điều kiện và cách nhận.',
  partnerNote: 'Ưu đãi đối tác áp dụng theo điều kiện của từng đối tác. Minh Việt Travel hỗ trợ kết nối và hướng dẫn nhận ưu đãi.',
  partnerEyebrow: 'Doanh nghiệp đối tác',
  partnerCardLabel: 'Ưu đãi từ đối tác',
  supplierTitle: 'Ưu đãi từ nhà cung cấp',
  supplierIntro: 'Chương trình của hãng bay, khách sạn, khu vui chơi, bảo hiểm… mà Minh Việt Travel đang bán. Mỗi thẻ ghi rõ nhà cung cấp, thời hạn, điều kiện và cách đặt.',
  supplierNote: 'Ưu đãi áp dụng theo điều kiện của từng nhà cung cấp. Minh Việt Travel kiểm tra chỗ, báo giá và đặt dịch vụ giúp bạn.',
  supplierEyebrow: 'Nhà cung cấp dịch vụ',
  supplierCardLabel: 'Ưu đãi từ nhà cung cấp',
  tabAllLabel: 'Tất cả ưu đãi',
}
