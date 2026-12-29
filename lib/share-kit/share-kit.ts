/**
 * Bộ chia sẻ nội dung (Share Kit): pure rules for turning one published
 * page (bài tin, tour ghép, ưu đãi) into a ready-to-post kit per social
 * channel: caption, hashtags, a link carrying UTM tags and the right image
 * size. No network, no storage: used by Admin, the image route and tests.
 *
 * Like a print shop's order form: the same flyer text is laid out for a
 * poster, a postcard and a phone screen, each with its own tracking code
 * printed on it, so the shop later knows which stack brought customers in.
 * Staff still hand the flyers out themselves (nothing is posted for them).
 */

export const SHARE_CHANNELS = ['facebook', 'zalo', 'tiktok', 'google_business'] as const
export type ShareChannel = (typeof SHARE_CHANNELS)[number]
export const isShareChannel = (v: unknown): v is ShareChannel => typeof v === 'string' && (SHARE_CHANNELS as readonly string[]).includes(v)

/** What a stored post may point at (migration 0040 + 0056: khách sạn, du thuyền for the AI assistant). */
export const SHARE_CONTENT_TYPES = ['article', 'group_tour', 'deal', 'hotel', 'cruise'] as const
export type ShareContentType = (typeof SHARE_CONTENT_TYPES)[number]
export const isShareContentType = (v: unknown): v is ShareContentType => typeof v === 'string' && (SHARE_CONTENT_TYPES as readonly string[]).includes(v)
/** What "Tạo bài chia sẻ" offers by hand (each has a public loader in lib/share-kit/sources.ts). */
export const SHARE_FORM_CONTENT_TYPES = ['article', 'group_tour', 'deal'] as const
export type ShareFormContentType = (typeof SHARE_FORM_CONTENT_TYPES)[number]
export const isShareFormContentType = (v: unknown): v is ShareFormContentType => typeof v === 'string' && (SHARE_FORM_CONTENT_TYPES as readonly string[]).includes(v)
export const CONTENT_TYPE_LABEL: Record<ShareContentType, string> = { article: 'Bài tin', group_tour: 'Tour ghép', deal: 'Ưu đãi', hotel: 'Khách sạn', cruise: 'Du thuyền' }

export type ChannelSpec = {
  label: string
  /** Hard limit we refuse to save above (channel limit or our DB check). */
  maxCaption: number
  /** Advice shown when exceeded (not blocking). */
  recommendedHashtags: number
  /** Image the download button produces. */
  image: { width: number; height: number; note: string }
  /** Links in the caption are clickable on this channel. */
  clickableLinks: boolean
  /** What {link} becomes when links are not clickable. */
  linkHint?: string
}

export const CHANNEL_SPECS: Record<ShareChannel, ChannelSpec> = {
  facebook: {
    label: 'Facebook',
    maxCaption: 5000,
    recommendedHashtags: 5,
    image: { width: 1080, height: 1350, note: 'Ảnh dọc 4:5 (1080×1350), hiển thị lớn nhất trên bảng tin điện thoại' },
    clickableLinks: true,
  },
  zalo: {
    label: 'Zalo',
    maxCaption: 2000,
    recommendedHashtags: 3,
    image: { width: 1080, height: 1080, note: 'Ảnh vuông 1:1 (1080×1080), đẹp cả trong nhật ký và nhóm Zalo' },
    clickableLinks: true,
  },
  tiktok: {
    label: 'TikTok',
    maxCaption: 2200,
    recommendedHashtags: 5,
    image: { width: 1080, height: 1920, note: 'Ảnh dọc 9:16 (1080×1920) cho bài ảnh TikTok' },
    clickableLinks: false,
    linkHint: 'link ở phần giới thiệu (bio)',
  },
  // Hồ sơ doanh nghiệp trên Google (Google Maps): 1.500 ký tự, link đặt ở nút "Tìm hiểu thêm", không cần hashtag.
  google_business: {
    label: 'Google Business',
    maxCaption: 1500,
    recommendedHashtags: 0,
    image: { width: 1200, height: 900, note: 'Ảnh ngang 4:3 (1200×900) cho bài đăng trên Hồ sơ doanh nghiệp Google' },
    clickableLinks: false,
    linkHint: 'bấm nút "Tìm hiểu thêm" bên dưới',
  },
}

/** One published page, reduced to what a caption needs. Built server-side from the public loaders. */
export type ShareSource = {
  type: ShareContentType
  /** Slug (article, tour ghép) or slug (deal). */
  ref: string
  title: string
  /** 1–2 sentence summary (excerpt / tour summary). */
  summary: string
  /** Path on the website, e.g. /tour-ghep-quoc-te/nhat-ban-6n5d. */
  path: string
  image: { src: string; alt: string } | null
  /** Short fact lines: "6 ngày 5 đêm", "Khởi hành: Hà Nội", "Hạn ưu đãi: 31/12/2026". Only true, stored data. */
  facts: string[]
  highlights: string[]
  /** Words turned into hashtags (destinations, category). */
  tagWords: string[]
}

export type ShareTemplates = Record<ShareChannel, string>

export const TEMPLATE_VARIABLES: { key: string; label: string }[] = [
  { key: 'tieu_de', label: 'Tiêu đề bài / tour / ưu đãi' },
  { key: 'mo_ta', label: 'Mô tả ngắn' },
  { key: 'thong_tin', label: 'Thông tin chính (thời gian, khởi hành, hạn ưu đãi…), mỗi ý một dòng' },
  { key: 'diem_noi_bat', label: 'Tối đa 3 điểm nổi bật, mỗi ý một dòng' },
  { key: 'link', label: 'Link có gắn UTM của kênh' },
  { key: 'hotline', label: 'Hotline / Zalo' },
  { key: 'hashtag', label: 'Hashtag' },
]

/** Replaces {bien}; unknown names stay as typed so a typo is visible. Collapses blank lines left by empty variables. */
export function renderTemplate(template: string, vars: Record<string, string>): string {
  const out = template.replace(/\{([a-z_]+)\}/g, (whole, name: string) => (name in vars ? vars[name] : whole))
  return out
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

const stripMarks = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')

/** "Hạ Long" → "#HaLong" (stripAccents, for words taken from content); typed tags keep accents: "du lịch" → "#DuLịch". */
export function toHashtag(word: string, { stripAccents = false }: { stripAccents?: boolean } = {}): string | null {
  const base = (stripAccents ? stripMarks(word) : word).replace(/^#+/, '')
  const parts = base.split(/[^\p{L}\p{N}_]+/u).filter(Boolean)
  if (parts.length === 0) return null
  const joined = parts.map((p) => (/^\p{Ll}/u.test(p) && parts.length > 1 ? p[0].toUpperCase() + p.slice(1) : p)).join('')
  if (!joined || /^\d+$/.test(joined) || joined.length > 40) return null
  return `#${joined}`
}

/** Brand tags from CMS first, then tags from the content; no duplicates (case/accents ignored); capped. */
export function buildHashtags(brandTags: string[], typeTags: string[], tagWords: string[], max = 8): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  const add = (tag: string | null) => {
    if (!tag) return
    const key = stripMarks(tag).toLowerCase()
    if (seen.has(key) || out.length >= max) return
    seen.add(key)
    out.push(tag)
  }
  for (const t of brandTags) add(toHashtag(t))
  for (const t of typeTags) add(toHashtag(t))
  for (const w of tagWords) add(toHashtag(w, { stripAccents: true }))
  return out
}

/** Lower-case, no accents, [a-z0-9-], max 80: safe for utm_campaign and the DB check. */
export function slugifyCampaign(text: string): string {
  return stripMarks(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '')
}

const CAMPAIGN_PREFIX: Record<ShareContentType, string> = { article: 'tin', group_tour: 'tour-ghep', deal: 'uu-dai', hotel: 'khach-san', cruise: 'du-thuyen' }

/** Default campaign name for a post: "tour-ghep-nhat-ban-6n5d". Staff may rename it (e.g. "tet-2027"). */
export function defaultCampaign(source: Pick<ShareSource, 'type' | 'ref'>): string {
  const full = slugifyCampaign(`${CAMPAIGN_PREFIX[source.type]}-${source.ref}`) || CAMPAIGN_PREFIX[source.type]
  if (full.length <= 40) return full
  // Keep reports readable: cut at a word boundary, max 40 characters.
  const cut = full.slice(0, 41)
  return cut.slice(0, cut.lastIndexOf('-') > 10 ? cut.lastIndexOf('-') : 40)
}

export const isValidCampaign = (v: string) => /^[a-z0-9][a-z0-9_-]{0,79}$/.test(v)

/** utm_source of a channel. "gbp" is what lib/attribution/attribution.ts files under Google Maps. */
export const utmSourceOf = (channel: ShareChannel) => (channel === 'google_business' ? 'gbp' : channel)

/**
 * Website link with UTM tags. utm_source matches the channel names the site
 * already recognises (lib/attribution/attribution.ts), so a lead from this
 * post shows "Facebook / Zalo / TikTok" + the campaign in Admin → Nguồn khách.
 */
export function buildShareUrl(siteUrl: string, path: string, channel: ShareChannel, campaign: string): string {
  const url = new URL(path.startsWith('/') ? path : `/${path}`, siteUrl)
  url.searchParams.set('utm_source', utmSourceOf(channel))
  url.searchParams.set('utm_medium', 'social')
  url.searchParams.set('utm_campaign', campaign)
  // Becomes the post's own code when it is copied (lib/share-kit/post-code.ts).
  url.searchParams.set('utm_content', 'share-kit')
  return url.toString()
}

export type CaptionInput = {
  source: ShareSource
  channel: ShareChannel
  template: string
  hashtags: string[]
  shareUrl: string
  hotline: string
}

export function buildCaption({ source, channel, template, hashtags, shareUrl, hotline }: CaptionInput): string {
  const spec = CHANNEL_SPECS[channel]
  const vars: Record<string, string> = {
    tieu_de: source.title,
    mo_ta: source.summary,
    thong_tin: source.facts.map((f) => `• ${f}`).join('\n'),
    diem_noi_bat: source.highlights
      .slice(0, 3)
      .map((h) => `✓ ${h}`)
      .join('\n'),
    link: spec.clickableLinks ? shareUrl : (spec.linkHint ?? 'link ở phần giới thiệu (bio)'),
    hotline,
    hashtag: hashtags.slice(0, spec.recommendedHashtags).join(' '),
  }
  return renderTemplate(template, vars)
}

export type KitWarning = { level: 'error' | 'warn'; message: string }

/** Problems shown next to a post before it can be sent for approval ('error' blocks saving). */
export function checkPost(input: { channel: ShareChannel; caption: string; hashtags: string[]; image: { src: string; width?: number; height?: number } | null }): KitWarning[] {
  const spec = CHANNEL_SPECS[input.channel]
  const out: KitWarning[] = []
  const caption = input.caption.trim()
  if (!caption) out.push({ level: 'error', message: 'Chưa có nội dung bài.' })
  if (caption.length > spec.maxCaption) out.push({ level: 'error', message: `${spec.label} giới hạn ${spec.maxCaption.toLocaleString('vi-VN')} ký tự, bài đang có ${caption.length.toLocaleString('vi-VN')}.` })
  if (/\{[a-z_]+\}/.test(caption)) out.push({ level: 'warn', message: 'Còn biến chưa thay, ví dụ {ten_bien}: kiểm tra lại mẫu caption.' })
  if (input.hashtags.length > spec.recommendedHashtags)
    out.push({ level: 'warn', message: spec.recommendedHashtags === 0 ? `${spec.label} không cần hashtag.` : `${spec.label} nên dùng tối đa ${spec.recommendedHashtags} hashtag.` })
  if (!input.image) out.push({ level: 'warn', message: 'Nội dung này chưa có ảnh: thêm ảnh bìa trong Admin trước khi đăng.' })
  else if (input.image.width && input.image.width < 800) out.push({ level: 'warn', message: `Ảnh gốc chỉ rộng ${input.image.width}px, đăng lên ${spec.label} có thể bị mờ.` })
  if (/\b\d{9,11}\b/.test(caption.replace(/[ .-]/g, '')) && !caption.includes('Hotline') && !caption.includes('hotline') && !caption.includes('Zalo')) {
    out.push({ level: 'warn', message: 'Bài có dãy số giống số điện thoại: chỉ để hotline công ty, không để số của khách.' })
  }
  return out
}

export const SHARE_STATUSES = ['draft', 'pending', 'approved', 'rejected', 'shared', 'archived'] as const
export type ShareStatus = (typeof SHARE_STATUSES)[number]
export const isShareStatus = (v: unknown): v is ShareStatus => typeof v === 'string' && (SHARE_STATUSES as readonly string[]).includes(v)
export const SHARE_STATUS_LABEL: Record<ShareStatus, string> = {
  draft: 'Nháp',
  pending: 'Chờ duyệt',
  approved: 'Đã duyệt, chờ đăng',
  rejected: 'Bị trả lại',
  shared: 'Đã đăng',
  archived: 'Lưu trữ',
}

/** UI mirror of the DB trigger (migration 0040): who may do what next. The DB is the real gate. */
export function allowedActions(post: { status: ShareStatus; createdBy: string }, actor: { userId: string; canCreate: boolean; canApprove: boolean; isSuperAdmin: boolean }) {
  const own = post.createdBy === actor.userId
  return {
    edit: actor.canCreate && ['draft', 'pending', 'rejected', 'approved'].includes(post.status),
    submit: actor.canCreate && ['draft', 'rejected'].includes(post.status),
    approve: actor.canApprove && post.status === 'pending' && (!own || actor.isSuperAdmin),
    reject: actor.canApprove && post.status === 'pending',
    /** Copy / download are for approved posts: what gets posted is what was approved. */
    copy: post.status === 'approved' || post.status === 'shared',
    markShared: actor.canCreate && post.status === 'approved',
    archive: (actor.canCreate || actor.canApprove) && post.status !== 'archived' && post.status !== 'shared',
  }
}
