/**
 * Trợ lý truyền thông: the owner-approved list of websites the AI may search
 * and the standing topics it writes about (migration 0056, Admin → AI Hub →
 * Trợ lý truyền thông). Pure rules, no database: shared by the Admin forms,
 * the server actions and the tests.
 *
 * Like a newsroom's "trusted sources" binder and its weekly beat sheet:
 * reporters may only quote numbers from the official binder, and each beat
 * has a target of stories per week.
 */

export const SOURCE_TIERS = ['official', 'news'] as const
export type SourceTier = (typeof SOURCE_TIERS)[number]
export const isSourceTier = (v: unknown): v is SourceTier => typeof v === 'string' && (SOURCE_TIERS as readonly string[]).includes(v)
export const SOURCE_TIER_LABEL: Record<SourceTier, string> = {
  official: 'Nhóm A · nguồn chính thức (được dùng cho ngày, giá, chính sách)',
  news: 'Nhóm B · báo, tin tức (chỉ để biết có tin, luôn ghi nguồn)',
}

export const TOPIC_CHANNELS = ['web', 'facebook', 'zalo', 'tiktok', 'google_business'] as const
export type TopicChannel = (typeof TOPIC_CHANNELS)[number]
export const isTopicChannel = (v: unknown): v is TopicChannel => typeof v === 'string' && (TOPIC_CHANNELS as readonly string[]).includes(v)
/** Owner order 20/12/2026: Fanpage → Zalo OA → TikTok → Google Business (web first: the article the posts link to). */
export const TOPIC_CHANNEL_LABEL: Record<TopicChannel, string> = {
  web: 'Web (Tin tức)',
  facebook: 'Facebook Fanpage',
  zalo: 'Zalo OA',
  tiktok: 'TikTok',
  google_business: 'Google Business',
}

export const PRODUCT_AREAS = ['group_tour', 'visa', 'flight', 'hotel', 'cruise', 'mice', 'ticket', 'hai_phong', 'general'] as const
export type ProductArea = (typeof PRODUCT_AREAS)[number]
export const isProductArea = (v: unknown): v is ProductArea => typeof v === 'string' && (PRODUCT_AREAS as readonly string[]).includes(v)
export const PRODUCT_AREA_LABEL: Record<ProductArea, string> = {
  group_tour: 'Tour ghép',
  visa: 'Visa',
  flight: 'Vé máy bay',
  hotel: 'Khách sạn & Resort',
  cruise: 'Du thuyền',
  mice: 'Tour đoàn (MICE)',
  ticket: 'Vé vui chơi',
  hai_phong: 'Du lịch Hải Phòng',
  general: 'Chung',
}

/** Owner 21/12/2026: 3 bài nháp mỗi ngày. */
export const DAILY_DRAFT_TARGET = 3
export const MAX_POSTS_PER_WEEK = 20

/** Owner 29/12/2026: each topic has its own news window (tin nóng 3 ngày, còn lại 10). Short of news → add sources, never older news. */
export const DEFAULT_NEWS_MAX_AGE_DAYS = 10
export const MAX_NEWS_MAX_AGE_DAYS = 30
/** Column value → days; the default covers a database without migration 0074. */
export const newsMaxAgeOf = (v: unknown): number => {
  const n = Number(v)
  return Number.isInteger(n) && n >= 1 && n <= MAX_NEWS_MAX_AGE_DAYS ? n : DEFAULT_NEWS_MAX_AGE_DAYS
}

/**
 * "https://www.Japan.travel/vi/news" → "japan.travel". Accepts what people
 * paste (scheme, www., path, port) and returns the bare host the DB check
 * allows, or null.
 */
export function normalizeDomain(input: string): string | null {
  let host = input.trim().toLowerCase()
  if (!host) return null
  host = host.replace(/^[a-z]+:\/\//, '').split(/[/?#]/)[0].replace(/:\d+$/, '').replace(/\.$/, '')
  if (host.startsWith('www.')) host = host.slice(4)
  if (host.length < 3 || host.length > 120) return null
  return /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(host) ? host : null
}

/** True when `url` is on `domain` or one of its sub-domains (news.baohaiphong.vn is on baohaiphong.vn). */
export function urlMatchesDomain(url: string, domain: string): boolean {
  let host: string
  try {
    host = new URL(url).hostname.toLowerCase().replace(/^www\./, '')
  } catch {
    return false
  }
  return host === domain || host.endsWith(`.${domain}`)
}

export type SourceInput = { domain: string; name: string; tier: SourceTier; note: string | null }

export function parseSourceInput(raw: { domain: unknown; name: unknown; tier: unknown; note?: unknown }): { ok: true; value: SourceInput } | { ok: false; message: string } {
  const domain = normalizeDomain(String(raw.domain ?? ''))
  if (!domain) return { ok: false, message: 'Tên miền không hợp lệ. Ví dụ đúng: japan.travel' }
  const name = String(raw.name ?? '').trim()
  if (!name || name.length > 120) return { ok: false, message: 'Nhập tên nguồn (tối đa 120 ký tự).' }
  if (!isSourceTier(raw.tier)) return { ok: false, message: 'Chọn nhóm A hoặc nhóm B.' }
  const note = String(raw.note ?? '').trim().slice(0, 500) || null
  return { ok: true, value: { domain, name, tier: raw.tier, note } }
}

export type TopicInput = {
  title: string
  brief: string
  productArea: ProductArea
  linkPath: string | null
  postsPerWeek: number
  newsMaxAgeDays: number
  channels: TopicChannel[]
}

export function parseTopicInput(raw: { title: unknown; brief: unknown; productArea: unknown; linkPath: unknown; postsPerWeek: unknown; newsMaxAgeDays: unknown; channels: unknown[] }): { ok: true; value: TopicInput } | { ok: false; message: string } {
  const title = String(raw.title ?? '').trim()
  if (!title || title.length > 160) return { ok: false, message: 'Nhập tên chủ đề (tối đa 160 ký tự).' }
  const brief = String(raw.brief ?? '').trim()
  if (brief.length > 2000) return { ok: false, message: 'Hướng dẫn cho AI tối đa 2.000 ký tự.' }
  if (!isProductArea(raw.productArea)) return { ok: false, message: 'Chọn mảng sản phẩm.' }
  const path = String(raw.linkPath ?? '').trim()
  if (path && !/^\/[^\s]{0,299}$/.test(path)) return { ok: false, message: 'Trang liên kết phải bắt đầu bằng / (ví dụ /visa).' }
  const perWeek = Number(raw.postsPerWeek)
  if (!Number.isInteger(perWeek) || perWeek < 0 || perWeek > MAX_POSTS_PER_WEEK) return { ok: false, message: `Số bài mỗi tuần từ 0 đến ${MAX_POSTS_PER_WEEK}.` }
  const maxAge = Number(raw.newsMaxAgeDays)
  if (!Number.isInteger(maxAge) || maxAge < 1 || maxAge > MAX_NEWS_MAX_AGE_DAYS) return { ok: false, message: `Số ngày lấy tin từ 1 đến ${MAX_NEWS_MAX_AGE_DAYS}.` }
  const channels = TOPIC_CHANNELS.filter((c) => raw.channels.includes(c))
  if (channels.length === 0) return { ok: false, message: 'Chọn ít nhất một kênh.' }
  return { ok: true, value: { title, brief, productArea: raw.productArea, linkPath: path || null, postsPerWeek: perWeek, newsMaxAgeDays: maxAge, channels } }
}

/** Weekly plan vs the owner's daily target, for the summary line on the topics page. */
export function weeklyPlan(topics: { postsPerWeek: number; isActive: boolean }[]) {
  const planned = topics.filter((t) => t.isActive).reduce((sum, t) => sum + t.postsPerWeek, 0)
  const target = DAILY_DRAFT_TARGET * 7
  return { planned, target, perDay: Math.round((planned / 7) * 10) / 10, gap: target - planned }
}
