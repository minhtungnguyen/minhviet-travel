import { z } from 'zod'
import type { ArticleBlock } from '@/modules/content/schemas/content.schema'
import { foldVietnamese } from '@/modules/content/domain/article-content'
import { normalizeDomain, urlMatchesDomain, type ProductArea, type SourceTier } from '@/lib/ai-marketing/config'

/**
 * Trợ lý truyền thông PR3: everything about one AI news draft that needs no
 * network or database, so it is unit-tested: the answer format Claude must
 * return, the code checks run on it, turning it into a Tin tức body, and
 * which topics the daily run picks.
 *
 * Like the checklist a sub-editor runs before a story reaches the editor:
 * every quote traced to a source on the approved list, no banned words, and
 * the house layout applied, whoever the reporter was.
 */

// ---------------------------------------------------------------------------
// Answer format (Claude → JSON)

const s = (max: number) => z.string().trim().min(1).max(max)

export const aiNewsSourceSchema = z.object({
  url: z.string().trim().url().max(1000),
  title: s(400),
  publisher: s(120),
  /** YYYY-MM-DD when the page shows a date, else null. */
  publishedOn: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable(),
  /** One or two sentences: what the draft took from this page (reviewer only). */
  usedFor: z.string().trim().max(800).nullable(),
})

/** Child categories of Tin tức → Hải Phòng (seed 0074). */
export const HAI_PHONG_SECTIONS = ['hai-phong-nang-dong', 'hai-phong-foodtour', 'check-in-cat-ba', 'den-chua-phia-tay-hai-phong'] as const
export type HaiPhongSection = (typeof HAI_PHONG_SECTIONS)[number]

export const aiNewsDraftSchema = z.object({
  /** 'no_news': nothing new and useful on the approved sources; no draft is written. */
  status: z.enum(['ok', 'no_news']),
  reason: z.string().trim().max(500).nullable(),
  /** Chooses the Tin tức category for broad topics. */
  scope: z.enum(['domestic', 'international']),
  /** Main place of the story (picks the cover photo; exact label from the Kho ảnh bìa list when one fits), else null. */
  place: z.string().trim().max(80).nullable().optional(),
  /** Topics of the Hải Phòng area only: which child category the story belongs to; null when it is not about Hải Phòng. */
  haiPhongSection: z.enum(HAI_PHONG_SECTIONS).nullable().optional(),
  title: z.string().trim().max(120),
  excerpt: z.string().trim().max(300),
  sections: z
    .array(z.object({ heading: s(200), paragraphs: z.array(s(1500)).min(1).max(6) }))
    .max(6),
  /** "Lưu ý cho khách": short practical points. */
  tips: z.array(s(300)).max(6),
  sources: z.array(aiNewsSourceSchema).max(6),
  social: z.object({
    facebook: z.string().trim().max(2500),
    zalo: z.string().trim().max(1200),
    tiktok: z.string().trim().max(1200),
    google_business: z.string().trim().max(1000),
  }),
  hashtags: z.array(s(40)).max(8),
})
export type AiNewsDraft = z.infer<typeof aiNewsDraftSchema>
export type AiNewsSource = z.infer<typeof aiNewsSourceSchema>

const asRecord = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {})
const asText = (v: unknown) => (v === null || v === undefined ? '' : v)
const clip = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : v)
const listOf = (v: unknown) => (Array.isArray(v) ? v.filter((x) => typeof x !== 'string' || x.trim()) : [])

/**
 * Reads Claude's JSON. Harmless slips are tidied (null for an empty text, a
 * long reviewer note, a date that is not YYYY-MM-DD, one hashtag too many);
 * the text visitors read is never cut: too long there is reported in
 * `problems`, so Claude is asked to shorten it.
 */
export function readDraftAnswer(answer: unknown): { draft: AiNewsDraft } | { problems: string } {
  if (!answer || typeof answer !== 'object' || Array.isArray(answer)) return { problems: 'không có đối tượng JSON hợp lệ' }
  const a = answer as Record<string, unknown>
  const noNews = a.status === 'no_news'
  const social = asRecord(a.social)
  const parsed = aiNewsDraftSchema.safeParse({
    status: a.status,
    reason: clip(a.reason ?? null, 500),
    scope: noNews ? 'domestic' : a.scope,
    place: clip(a.place ?? null, 80),
    haiPhongSection: HAI_PHONG_SECTIONS.find((s) => s === a.haiPhongSection) ?? null,
    title: noNews ? '' : asText(a.title),
    excerpt: noNews ? '' : asText(a.excerpt),
    sections: noNews ? [] : listOf(a.sections),
    tips: noNews ? [] : listOf(a.tips).slice(0, 6),
    sources: noNews
      ? []
      : listOf(a.sources).slice(0, 6).map((item) => {
          const src = asRecord(item)
          const day = typeof src.publishedOn === 'string' ? /^\d{4}-\d{2}-\d{2}/.exec(src.publishedOn.trim())?.[0] : null
          return { url: src.url, title: clip(src.title || src.url, 400), publisher: clip(src.publisher || src.url, 120), publishedOn: day ?? null, usedFor: clip(src.usedFor ?? null, 800) }
        }),
    social: noNews ? { facebook: '', zalo: '', tiktok: '', google_business: '' } : { facebook: asText(social.facebook), zalo: asText(social.zalo), tiktok: asText(social.tiktok), google_business: asText(social.google_business) },
    hashtags: noNews ? [] : listOf(a.hashtags).filter((h) => typeof h === 'string' && h.trim().length <= 40).slice(0, 8),
  })
  if (parsed.success) return { draft: parsed.data }
  return { problems: parsed.error.issues.slice(0, 6).map((i) => `${i.path.join('.') || 'JSON'}: ${i.message}`).join('; ').slice(0, 600) }
}

// ---------------------------------------------------------------------------
// Code checks

export type DraftCheck = { level: 'error' | 'warn'; code: string; message: string }

export type CheckContext = {
  /** Active sources at run time. */
  sources: { domain: string; tier: SourceTier }[]
  /** Every page URL the search/fetch tools actually returned during this run. */
  seenUrls: string[]
  bannedPhrases: string[]
  /** Source URLs used by other drafts in the last 30 days. */
  recentUrls: string[]
  today: string
  /** News window in days. */
  newsMaxAgeDays: number
}

/** Comparable form of a URL: no scheme, no www., no fragment, no trailing slash, no utm_*. */
export function urlKey(input: string): string {
  try {
    const u = new URL(input)
    for (const k of [...u.searchParams.keys()]) if (k.startsWith('utm_')) u.searchParams.delete(k)
    const host = u.hostname.toLowerCase().replace(/^www\./, '')
    const path = u.pathname.replace(/\/+$/, '')
    const q = u.searchParams.toString()
    return `${host}${path}${q ? `?${q}` : ''}`
  } catch {
    return input.trim().toLowerCase()
  }
}

export function sourceTierOf(url: string, sources: CheckContext['sources']): SourceTier | null {
  const match = sources.filter((src) => urlMatchesDomain(url, src.domain)).sort((a, b) => b.domain.length - a.domain.length)[0]
  return match ? match.tier : null
}

/** All visible text of a draft, for the word checks. */
export function draftTexts(d: AiNewsDraft): string[] {
  return [d.title, d.excerpt, ...d.sections.flatMap((x) => [x.heading, ...x.paragraphs]), ...d.tips, d.social.facebook, d.social.zalo, d.social.tiktok, d.social.google_business]
}

const fold = (v: string) => foldVietnamese(v).replace(/\s+/g, ' ')

/** Banned phrase as a whole word/phrase, accents and case ignored ("Cao Cấp" matches "cao cấp"; "cấp cao" does not). */
export function findBannedPhrases(texts: string[], banned: string[]): string[] {
  const hay = ` ${fold(texts.join(' \n '))} `
  return banned.filter((phrase) => {
    const needle = fold(phrase).trim()
    if (!needle) return false
    const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`).test(hay)
  })
}

/** Money amounts: "1.200.000đ", "2 triệu", "50 USD", "$80", "300k"; not counts such as "5 triệu lượt khách". */
const PRICE = /(\d[\d.,]*\s*(đ|đồng|vnđ|vnd|usd|\$|(triệu|nghìn|ngàn)(?!\s*(lượt|khách|du khách|người|hành khách|ghế|chỗ|chuyến|phòng|m2|ha\b))|tr\b|k\b|yên|euro|eur|nhân dân tệ|tệ))|(\$\s*\d)/i
/** "N năm" counts (owner rule 30/11: never show how many years). */
const YEARS = /\b\d+\s*năm\s+(kinh nghiệm|hoạt động|phát triển|đồng hành|phục vụ)/i

/** Notes to the editorial team that must never reach visitors (seen in the first live run, 22/12/2026). */
const INTERNAL_NOTE = /(biên tập viên|bài nháp|bản nháp|nguồn nhóm [ab](?![\p{L}])|\(nếu có\) sẽ được|(gắn|chèn|bổ sung) (kèm )?(ở|vào) cuối bài|hệ thống (tự|sẽ) (gắn|chèn|thêm))/iu

export function findInternalNote(texts: string[]): string | null {
  for (const t of texts) for (const sentence of t.split(/(?<=[.!?])\s+/)) if (INTERNAL_NOTE.test(sentence)) return sentence
  return null
}

export function wordCount(d: AiNewsDraft): number {
  return d.sections
    .flatMap((x) => x.paragraphs)
    .join(' ')
    .split(/\s+/)
    .filter(Boolean).length
}

const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000)

export const addDays = (iso: string, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)

const isoDay = (y: string, m: string, day: string): string | null => {
  const iso = `${y}-${m}-${day}`
  return Number.isNaN(Date.parse(`${iso}T00:00:00Z`)) || addDays(iso, 0) !== iso ? null : iso
}

/**
 * Publishing day written in the page address, as several Vietnamese papers
 * do: dantri.com.vn "-20261210…htm", tuoitre.vn "-100261210…htm", thanhnien.vn
 * "-185261215…htm", baochinhphu.vn "-102260820…htm", or "/2026/12/10/".
 */
export function dateInUrl(url: string): string | null {
  const full = /-(20\d{2})(\d{2})(\d{2})\d{6,}\.html?/.exec(url) ?? /\/(20\d{2})\/(\d{2})\/(\d{2})\//.exec(url)
  if (full) return isoDay(full[1], full[2], full[3])
  const short = /-(?:100|185|102)(\d{2})(\d{2})(\d{2})\d{6,}\.html?/.exec(url)
  return short ? isoDay(`20${short[1]}`, short[2], short[3]) : null
}

/** The search tool's page age ("December 10, 2026", "3 days ago") as a day. */
export function dateOfPageAge(pageAge: string | null | undefined, today: string): string | null {
  if (!pageAge) return null
  const ago = /^(\d+)\s+(minute|hour|day|week|month|year)s?\s+ago$/i.exec(pageAge.trim())
  if (ago) return addDays(today, -Number(ago[1]) * { minute: 0, hour: 0, day: 1, week: 7, month: 30, year: 365 }[ago[2].toLowerCase() as 'day'])
  const iso = /^\d{4}-\d{2}-\d{2}/.exec(pageAge)?.[0]
  if (iso) return iso
  const parsed = Date.parse(`${pageAge} UTC`)
  return Number.isNaN(parsed) ? null : new Date(parsed).toISOString().slice(0, 10)
}

/** Fills in each source's day: the address first (cannot be misread), then what Claude noted, then the search tool. */
export function withSourceDates(d: AiNewsDraft, pages: Record<string, { pageAge: string | null }>, today: string): AiNewsDraft {
  const ageByKey = new Map(Object.entries(pages).map(([url, p]) => [urlKey(url), p.pageAge]))
  return { ...d, sources: d.sources.map((src) => ({ ...src, publishedOn: dateInUrl(src.url) ?? src.publishedOn ?? dateOfPageAge(ageByKey.get(urlKey(src.url)), today) })) }
}

/**
 * Owner rule 29/12/2026: only news of the topic's last `newsMaxAgeDays` days. The
 * story needs a source dated inside the window and no newspaper page from
 * before it; an older official page may only back up a rule still in force.
 */
export function freshnessChecks(d: AiNewsDraft, ctx: Pick<CheckContext, 'sources' | 'today' | 'newsMaxAgeDays'>): DraftCheck[] {
  const out: DraftCheck[] = []
  if (d.status !== 'ok' || d.sources.length === 0) return out
  let fresh = false
  for (const src of d.sources) {
    const age = src.publishedOn ? daysBetween(src.publishedOn, ctx.today) : null
    if (age === null || age < -1) {
      out.push({ level: 'warn', code: 'undated_source', message: `Không rõ ngày đăng của nguồn: ${src.url}` })
    } else if (age <= ctx.newsMaxAgeDays) {
      fresh = true
    } else if (sourceTierOf(src.url, ctx.sources) === 'official') {
      out.push({ level: 'warn', code: 'old_background', message: `Trang chính thức đăng ${dmy(src.publishedOn!)}, chỉ dùng để đối chiếu: kiểm tra còn hiệu lực không.` })
    } else {
      out.push({ level: 'error', code: 'old_news', message: `Tin báo đăng ${dmy(src.publishedOn!)}, cũ hơn ${ctx.newsMaxAgeDays} ngày: ${src.url}` })
    }
  }
  if (!fresh) out.push({ level: 'error', code: 'no_recent_source', message: `Không có nguồn nào ghi ngày đăng trong ${ctx.newsMaxAgeDays} ngày gần nhất.` })
  return out
}

export function runDraftChecks(d: AiNewsDraft, ctx: CheckContext): DraftCheck[] {
  const out: DraftCheck[] = []
  if (d.status !== 'ok') return out
  if (!d.title) out.push({ level: 'error', code: 'no_title', message: 'Bài chưa có tiêu đề.' })
  if (d.sources.length === 0) out.push({ level: 'error', code: 'no_source', message: 'Bài không ghi nguồn nào.' })
  const seen = new Set(ctx.seenUrls.map(urlKey))
  const recent = new Set(ctx.recentUrls.map(urlKey))
  let official = 0
  for (const src of d.sources) {
    const tier = sourceTierOf(src.url, ctx.sources)
    if (!tier) {
      out.push({ level: 'error', code: 'source_not_allowed', message: `Nguồn ngoài danh sách được duyệt: ${normalizeDomain(src.url) ?? src.url}` })
      continue
    }
    if (tier === 'official') official += 1
    if (!seen.has(urlKey(src.url))) out.push({ level: 'error', code: 'source_not_read', message: `AI ghi nguồn nhưng không thật sự mở trang này: ${src.url}` })
    if (recent.has(urlKey(src.url))) out.push({ level: 'warn', code: 'source_reused', message: `Trang nguồn này đã được dùng cho bài khác trong 30 ngày: ${src.url}` })
  }
  out.push(...freshnessChecks(d, ctx))
  if (d.sources.length > 0 && official === 0) out.push({ level: 'warn', code: 'news_only', message: 'Chỉ có nguồn báo chí: nên đối chiếu ngày, giá, chính sách với nguồn chính thức.' })
  const texts = draftTexts(d)
  const banned = findBannedPhrases(texts, ctx.bannedPhrases)
  if (banned.length) out.push({ level: 'error', code: 'banned_word', message: `Có từ cấm: ${banned.join(', ')}` })
  const note = findInternalNote(texts)
  if (note) out.push({ level: 'error', code: 'internal_note', message: `Có câu ghi chú nội bộ, phải xóa trước khi đăng: "${note.slice(0, 200)}"` })
  if (texts.some((t) => YEARS.test(t))) out.push({ level: 'error', code: 'years_count', message: 'Có câu kiểu "N năm kinh nghiệm": không dùng số năm.' })
  if (texts.some((t) => PRICE.test(t))) out.push({ level: 'warn', code: 'price', message: 'Bài có nêu số tiền: kiểm tra đúng với nguồn chính thức, không phải giá bán của Minh Việt.' })
  const words = wordCount(d)
  if (d.sections.length < 2 || words < 250) out.push({ level: 'error', code: 'too_short', message: `Bài quá ngắn (${words} chữ).` })
  if (words > 1600) out.push({ level: 'warn', code: 'too_long', message: `Bài dài ${words} chữ: nên rút gọn.` })
  for (const [channel, text] of Object.entries(d.social)) {
    if (!text) out.push({ level: 'warn', code: 'social_missing', message: `Chưa có bài cho ${channel}.` })
    if (/https?:\/\//i.test(text)) out.push({ level: 'warn', code: 'social_link', message: `Bài ${channel} tự chèn link: link đúng do hệ thống gắn, nên xóa link AI viết.` })
  }
  return out
}

export const hasBlockingCheck = (checks: DraftCheck[]) => checks.some((c) => c.level === 'error')

// ---------------------------------------------------------------------------
// Tin tức category and article body

/** Category slug (prod 22/12/2026) and service-topic key for each product area. */
export function categoryFor(area: ProductArea, scope: AiNewsDraft['scope'], haiPhongSection?: HaiPhongSection | null): { category: string; serviceTopic: string | null } {
  const travel = scope === 'domestic' ? 'du-lich-viet-nam' : 'du-lich-quoc-te'
  switch (area) {
    case 'visa':
      return { category: 'visa', serviceTopic: 'visa' }
    case 'flight':
      return { category: 've-may-bay', serviceTopic: 've-may-bay' }
    case 'hotel':
      return { category: 'khach-san-du-thuyen', serviceTopic: 'khach-san-resort' }
    case 'cruise':
      return { category: 'khach-san-du-thuyen', serviceTopic: 'du-thuyen' }
    case 'mice':
      return { category: 'doanh-nghiep-mice', serviceTopic: 'mice' }
    case 'ticket':
      return { category: 've-vui-choi', serviceTopic: 've-vui-choi' }
    case 'hai_phong':
      return { category: haiPhongSection ?? 'du-lich-viet-nam', serviceTopic: 'tour' }
    case 'group_tour':
      return { category: travel, serviceTopic: 'tour' }
    default:
      return { category: travel, serviceTopic: null }
  }
}

/** Button link: a story about Việt Nam under an overseas-tour topic goes to the domestic tours instead. */
export function ctaPath(linkPath: string | null, scope: AiNewsDraft['scope']): string | null {
  if (scope === 'domestic' && linkPath === '/tour-ghep-quoc-te') return '/tour-ghep-trong-nuoc'
  if (scope === 'international' && linkPath === '/tour-ghep-trong-nuoc') return '/tour-ghep-quoc-te'
  return linkPath
}

const dmy = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`

export type BodyOptions = {
  linkPath: string | null
  today: string
  disclaimer: string
  cta: { title: string; description: string; label: string }
  domainOf: (url: string) => string
}

/** Sections → headings + paragraphs, then tips, call-to-action, sources and the closing note. */
export function buildArticleBody(d: AiNewsDraft, opt: BodyOptions): ArticleBlock[] {
  const blocks: ArticleBlock[] = []
  for (const section of d.sections) {
    blocks.push({ type: 'heading', level: 2, text: section.heading })
    for (const p of section.paragraphs) blocks.push({ type: 'paragraph', text: p })
  }
  if (d.tips.length) {
    blocks.push({ type: 'heading', level: 2, text: 'Lưu ý cho khách' })
    blocks.push({ type: 'list', ordered: false, items: d.tips })
  }
  blocks.push({ type: 'cta', title: opt.cta.title, ...(opt.cta.description ? { description: opt.cta.description } : {}), label: opt.cta.label, href: opt.linkPath || '/contact' })
  if (d.sources.length) {
    blocks.push({ type: 'heading', level: 2, text: 'Nguồn tham khảo' })
    blocks.push({
      type: 'list',
      ordered: true,
      items: d.sources.map((src) => `${src.title} (${src.publisher}, ${opt.domainOf(src.url)}${src.publishedOn ? `, ${dmy(src.publishedOn)}` : ''})`.slice(0, 1000)),
    })
  }
  blocks.push({ type: 'callout', tone: 'info', text: `${opt.disclaimer} Cập nhật ngày ${dmy(opt.today)}.` })
  return blocks
}

// ---------------------------------------------------------------------------
// Daily run: which topics

export type PlannedTopic = { id: string; postsPerWeek: number; sortOrder: number; isActive: boolean }

/**
 * Picks `count` topics: the ones furthest behind their weekly target. A search
 * that found no news is not a draft, so it never uses up the target; it only
 * sends the topic behind the ones that were tried less.
 * Never goes past a topic's weekly target.
 */
export function pickTopics<T extends PlannedTopic>(topics: T[], writtenThisWeek: Record<string, number>, count: number, triedThisWeek: Record<string, number> = writtenThisWeek): T[] {
  return topics
    .filter((t) => t.isActive && t.postsPerWeek > 0 && (writtenThisWeek[t.id] ?? 0) < t.postsPerWeek)
    .map((t) => ({ t, left: t.postsPerWeek - (writtenThisWeek[t.id] ?? 0), share: (triedThisWeek[t.id] ?? 0) / t.postsPerWeek }))
    .sort((a, b) => a.share - b.share || b.left - a.left || a.t.sortOrder - b.t.sortOrder)
    .slice(0, Math.max(0, count))
    .map((x) => x.t)
}

/** One run of this week. `day` = its date in Việt Nam (YYYY-MM-DD). */
export type WeekRun = { topicId: string | null; automatic: boolean; day: string; status: string; hasArticle: boolean }

/** Searches paid for on one morning, at most: twice the drafts wanted (3 drafts → 6 topics). */
export const TRIES_PER_DRAFT = 2

/**
 * Today's topics. When a topic has no news, the next one takes its place
 * (owner 29/12/2026), like an editor who sends the reporter to another beat
 * instead of leaving a hole in the page.
 *
 * `replacing` = how many topics of the running batch found nothing. It keeps a
 * technical failure from being "replaced": the 07:20 call retries those.
 */
export function planTopics<T extends PlannedTopic>(input: { topics: T[]; runs: WeekRun[]; today: string; draftsPerDay: number; replacing?: number }): { topics: T[]; skipped: string | null } {
  const { topics, today, draftsPerDay, replacing } = input
  const written: Record<string, number> = {}
  const tried: Record<string, number> = {}
  const triedToday = new Set<string>()
  let draftsToday = 0
  let searchesToday = 0
  for (const r of input.runs) {
    const failed = r.status === 'failed'
    // Still being written counts as a draft, so two calls never plan the same one.
    const isDraft = r.hasArticle || r.status === 'queued' || r.status === 'processing'
    if (r.day === today) {
      if (r.topicId && (!failed || replacing !== undefined)) triedToday.add(r.topicId)
      if (r.automatic && !failed) searchesToday++
      if (r.automatic && !failed && isDraft) draftsToday++
    }
    if (!r.topicId || failed) continue
    tried[r.topicId] = (tried[r.topicId] ?? 0) + 1
    if (isDraft) written[r.topicId] = (written[r.topicId] ?? 0) + 1
  }
  const missing = draftsPerDay - draftsToday
  if (missing <= 0) return { topics: [], skipped: 'Hôm nay đã soạn đủ số bài.' }
  const searchesLeft = draftsPerDay * TRIES_PER_DRAFT - searchesToday
  if (searchesLeft <= 0) return { topics: [], skipped: `Hôm nay đã tìm ${searchesToday} chủ đề mà không đủ tin mới.` }
  const picked = pickTopics(topics.filter((t) => !triedToday.has(t.id)), written, Math.min(missing, searchesLeft, replacing ?? missing), tried)
  return { topics: picked, skipped: picked.length ? null : 'Các chủ đề còn lại đã đủ số bài của tuần hoặc đã tìm hôm nay.' }
}

/** Monday 00:00 of this week in Việt Nam, as ISO. */
export function vietnamWeekStart(now = new Date()): string {
  const vn = new Date(now.getTime() + 7 * 3600_000)
  const day = (vn.getUTCDay() + 6) % 7
  return new Date(Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate() - day) - 7 * 3600_000).toISOString()
}
