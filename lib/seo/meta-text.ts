/**
 * Search-result texts built from a page's own title or summary when the
 * editor left "Tiêu đề SEO" / "Mô tả SEO" empty.
 *
 * Google shows roughly 60 characters of a title and 160 of a description.
 * A raw post title such as "✈️ DOANH NGHIỆP HẢI PHÒNG – BAY QUỐC TẾ NGAY TỪ
 * CÁT BI!" + " | Minh Việt Travel" is cut mid-word in the results and the
 * emoji wastes the first characters, so the fallback is cleaned first:
 * emoji removed, spaces collapsed, cut at a word boundary with "…".
 * Texts an editor typed on purpose are never passed through here.
 */

export const SEO_TITLE_MAX = 60
export const SEO_DESCRIPTION_MAX = 160
export const SEO_BRAND_SUFFIX = ' | Minh Việt Travel'

// Pictographs, flags, keycaps and the joiners/selectors that glue emoji together.
const EMOJI = /[\p{Extended_Pictographic}\p{Regional_Indicator}\u{1F3FB}-\u{1F3FF}\u{20E3}\u{FE0E}\u{FE0F}\u{200D}]/gu

/** Removes emoji and collapses whitespace; also drops separators left dangling at either end. */
export function cleanMetaText(text: string | null | undefined): string {
  return (text ?? '')
    .normalize('NFC')
    .replace(EMOJI, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[\s\-–—|:·•,]+/u, '')
    .replace(/[\s\-–—|:·•,]+$/u, '')
}

/** Cuts at the last whole word that fits `max` (counting the "…"). */
export function truncateAtWord(text: string, max: number): string {
  const chars = Array.from(text)
  if (chars.length <= max) return text
  const head = chars.slice(0, max - 1).join('')
  // The head already ends on a whole word when the next character is a space.
  const endsOnWord = /\s/u.test(chars[max - 1] ?? '')
  const lastSpace = head.lastIndexOf(' ')
  // A single very long word: hard cut rather than an empty string.
  const cut = endsOnWord ? head : lastSpace >= Math.floor(max / 2) ? head.slice(0, lastSpace) : head
  return `${cut.replace(/[\s\-–—|:·•,;.]+$/u, '')}…`
}

/**
 * "<title> | Minh Việt Travel", at most 60 characters: a long title is cut
 * at a word so the brand always stays (see composeSeoTitle). With another
 * suffix: the title alone when both don't fit.
 */
export function buildSeoTitle(title: string | null | undefined, suffix: string = SEO_BRAND_SUFFIX, max: number = SEO_TITLE_MAX): string {
  // Owner 20/12/2026: the brand is always kept; long titles are cut instead.
  if (suffix === SEO_BRAND_SUFFIX) return composeSeoTitle(title, { max })
  const clean = fixShoutingCase(cleanMetaText(title))
  if (!clean) return suffix.replace(/^\s*\|\s*/, '')
  const withSuffix = `${clean}${suffix}`
  if (Array.from(withSuffix).length <= max) return withSuffix
  return truncateAtWord(clean, max)
}

/** A summary cleaned and cut to 160 characters at a word boundary. */
export function buildMetaDescription(text: string | null | undefined, max: number = SEO_DESCRIPTION_MAX): string {
  return truncateAtWord(cleanMetaText(text), max)
}

/* ------------------------------------------------------------------ */
/* Tự sinh SEO theo công thức (owner 20/12/2026, Hướng A, không dùng AI) */
/* ------------------------------------------------------------------ */

export const SEO_BRAND = 'Minh Việt Travel'
/** Homepage domain shown at the end of every auto description (owner 20/12/2026). */
export const SEO_SITE_DOMAIN = 'minhviettravel.com'
export const SEO_DESCRIPTION_CLOSING = `${SEO_BRAND} – ${SEO_SITE_DOMAIN}`

/**
 * Short words that are real abbreviations or codes and must stay in capitals
 * when an ALL-CAPS title is softened ("BAY THẲNG CÁT BI (HPH)" → "Bay Thẳng
 * Cát Bi (HPH)"). Words with digits ("4N3Đ", "2027") are never touched.
 */
const KEEP_UPPER = new Set([
  'AI', 'API', 'ASEAN', 'CP', 'TNHH', 'JSC', 'CLB', 'HĐQT', 'HBA', 'LCC', 'GDP', 'FIT', 'GIT', 'B2B', 'BKNS', 'CEO', 'CTV', 'CZ', 'DAD', 'DBV', 'DC', 'ESIM', 'FDI', 'GPS', 'HAN', 'HCM', 'HPH', 'HR', 'ICN',
  'KCN', 'KS', 'MICE', 'NQ', 'OTA', 'PDF', 'PQC', 'QH', 'QR', 'SGN', 'SIM', 'SUV', 'TDAC', 'TP', 'TPE', 'TRC', 'UBND', 'UNESCO',
  'USD', 'VAT', 'VIP', 'VJ', 'VN', 'VNA', 'VND', 'VSIP', 'CXR', 'HUI', 'VCA', 'VII', 'NRT', 'KIX', 'BKK', 'SIN', 'KUL', 'TSN', 'NBA',
])

const WORD = /[\p{L}\p{N}]+/gu
function shouts(text: string): boolean {
  const letterWords = (text.match(WORD) ?? []).filter((w) => /\p{L}/u.test(w))
  const caps = letterWords.filter(isCapsWord)
  return caps.length >= 2 && caps.length / Math.max(letterWords.length, 1) >= 0.4
}

const isCapsWord = (w: string) => /\p{L}/u.test(w) && !/\p{N}/u.test(w) && Array.from(w).length >= 2 && w === w.toUpperCase() && w !== w.toLowerCase()

/**
 * "COMBO DU LỊCH – TIẾT KIỆM HƠN ĐẶT LẺ" → "Combo Du Lịch – Tiết Kiệm Hơn Đặt Lẻ".
 * Only text that shouts (at least two capital words making up 40% or more
 * of its words) is changed, and then every capital word becomes Title Case,
 * which never lowercases a place name. A single capital word in normal text
 * ("Washington DC", "tour MICE") is left alone.
 */
export function fixShoutingCase(text: string): string {
  // Judge each part between separators on its own: "KÝ SỰ TÂY NGUYÊN – NGÀY 2: Măng Đen – Kon Tum".
  // Once one part shouts, a lone capital word elsewhere ("NGÀY 2") is part of it too.
  const parts = text.split(/\s[–—|-]\s|:\s/u)
  if (!shouts(text) && !parts.some(shouts)) return text
  return text.replace(WORD, (w) => {
    if (!isCapsWord(w) || KEEP_UPPER.has(w)) return w
    const [first, ...rest] = Array.from(w.toLowerCase())
    return `${first.toUpperCase()}${rest.join('')}`
  })
}

/** Lowercase, no Vietnamese marks: for "is this word already in the title?" checks. */
export function foldText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
}

const foldedWords = (text: string) => (foldText(text).match(WORD) ?? []).filter(Boolean)

/** True when every word of `part` already appears in `text` (marks and case ignored). */
export function containsAllWords(text: string, part: string): boolean {
  const have = new Set(foldedWords(text))
  // "Danang" in a hotel name counts as "Đà Nẵng".
  const joined = foldText(text).replace(/[^a-z0-9]/g, '')
  const words = foldedWords(part)
  if (words.length === 0) return true
  return words.every((w) => have.has(w)) || joined.includes(words.join(''))
}

const len = (s: string) => Array.from(s).length


/**
 * Title formula "Tên (+ loại + địa điểm) | Minh Việt Travel", never over 60
 * characters, the brand always kept (owner 20/12/2026):
 * - the name is cleaned (emoji, ALL CAPS);
 * - `prefix` ("Tour ") is put in front when the name doesn't start with it
 *   and it still fits;
 * - the first qualifier that adds new words and still fits is appended after
 *   " – " (pass the richest first: "Resort 5 sao Cát Bà", then "Cát Bà");
 * - a name too long for the brand is cut at a word, then the brand added.
 */
export function composeSeoTitle(
  name: string | null | undefined,
  options: { qualifiers?: (string | null | undefined)[]; prefix?: string; max?: number } = {},
): string {
  const max = options.max ?? SEO_TITLE_MAX
  const base = fixShoutingCase(cleanMetaText(name))
  if (!base) return SEO_BRAND
  const brandIn = (text: string) => foldText(text).includes(foldText(SEO_BRAND))
  // A title that already names the brand needs no suffix, as long as the
  // brand survives the cut; otherwise cut it shorter and add the suffix.
  if (brandIn(base)) {
    const whole = shortenTitle(base, max)
    if (brandIn(whole)) return whole
  }
  const suffix = SEO_BRAND_SUFFIX
  const room = max - len(suffix)
  if (len(base) > room) return `${shortenTitle(base, room)}${suffix}`

  let title = base
  const prefix = options.prefix?.trim()
  if (prefix && !foldText(base).startsWith(foldText(prefix))) {
    const withPrefix = `${prefix} ${base}`
    if (len(withPrefix) <= room) title = withPrefix
  }
  for (const raw of options.qualifiers ?? []) {
    const q = fixShoutingCase(cleanMetaText(raw))
    if (!q || containsAllWords(title, q)) continue
    const candidate = `${title} – ${q}`
    if (len(candidate) <= room) {
      title = candidate
      break
    }
  }
  return brandIn(title) ? title : `${title}${suffix}`
}

/**
 * A title too long for the brand: keep its first whole part ("Đài Loan:
 * Cao Hùng – Đài Trung" → "Đài Loan: Cao Hùng") when that part is long
 * enough to mean something, otherwise cut at a word with "…".
 */
export function shortenTitle(text: string, max: number): string {
  if (len(text) <= max) return text
  const boundary = /\s[–—|-]\s|:\s|\s\(|,\s|\s\+\s/gu
  let best = ''
  for (const m of text.matchAll(boundary)) {
    const head = text.slice(0, m.index).trim()
    if (len(head) <= max) best = head
  }
  if (len(best) >= Math.min(24, Math.floor(max * 0.55))) return balanceBrackets(best)
  return balanceBrackets(truncateAtWord(text, max))
}

/** Drops a dangling "(" part left by a cut. */
function balanceBrackets(text: string): string {
  const open = (text.match(/\(/g) ?? []).length
  const close = (text.match(/\)/g) ?? []).length
  if (open <= close) return text
  const cut = text.slice(0, text.lastIndexOf('(')).replace(/[\s\-–—|:·•,]+$/u, '').trim()
  return cut || text
}

/** Cuts a sentence at its last clause (", " "; " ": " " – ") that fits, else at a word. */
export function truncateAtClause(text: string, max: number): string {
  if (len(text) <= max) return text
  const chars = Array.from(text)
  const head = chars.slice(0, max - 1).join('')
  const m = [...head.matchAll(/[,;:]\s|\s[–—-]\s/gu)].pop()
  if (m && m.index !== undefined && len(head.slice(0, m.index)) >= max * 0.75) return `${head.slice(0, m.index).trim()}…`
  return truncateAtWord(text, max)
}

/** Prices or money amounts: a sentence with one is left out where the page must not show prices. */
const MONEY =
  /\d[\d.,]*\s*(?:đồng|vnđ|vnd|usd|\$|triệu|nghìn|ngàn|(?:đ|tr|k)(?!\p{L}))|(?:\$|usd|vnd)\s?\d|giá\s+(?:chỉ|từ|chỉ từ)\s+\d/iu

export function hasMoney(text: string): boolean {
  return MONEY.test(text)
}

/** Markdown-ish marks editors type in paragraphs: "**đậm**", "[chữ](link)". */
function stripInlineMarks(text: string): string {
  return text.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*_`#>]+/g, '')
}

/** Splits into sentences, each ending with its own punctuation. */
export function splitSentences(text: string | null | undefined): string[] {
  const clean = fixShoutingCase(cleanMetaText(stripInlineMarks(text ?? '')))
  if (!clean) return []
  return clean
    .split(/(?<=[.!?…])\s+(?=[\p{Lu}\p{N}"“(])/u)
    .map((s) => s.trim())
    .filter(Boolean)
}

const endSentence = (s: string) => (/[.!?…]$/u.test(s) ? s : `${s}.`)

/**
 * Description formula (~150, never over 160 characters): sentences from the
 * page's own texts in the order given (facts, summary, first paragraph...),
 * packed whole while they fit, then "Minh Việt Travel – minhviettravel.com"
 * at the end. Nothing is invented: every word comes from `parts`.
 * With `noMoney`, sentences that mention a price are left out.
 */
export function composeMetaDescription(
  parts: (string | null | undefined)[],
  options: { noMoney?: boolean; max?: number; closing?: string } = {},
): string {
  const max = options.max ?? SEO_DESCRIPTION_MAX
  const sentences = parts.flatMap(splitSentences).filter((s) => !(options.noMoney && hasMoney(s)))
  const seen = new Set<string>()
  const unique = sentences.filter((s) => {
    const key = foldText(s).replace(/[^a-z0-9]/g, '')
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  const all = unique.join(' ')
  const closingText = options.closing ?? SEO_DESCRIPTION_CLOSING
  const closing = closingText && !foldText(all).includes(foldText(SEO_SITE_DOMAIN)) ? closingText : ''
  const room = max - (closing ? len(closing) + 1 : 0)

  let text = ''
  for (const sentence of unique) {
    const s = endSentence(sentence)
    const next = text ? `${text} ${s}` : s
    if (len(next) <= room) {
      text = next
      continue
    }
    // Still short: fill the space with the start of this sentence, cut at a word.
    if (len(text) < room * 0.6) {
      const left = room - (text ? len(text) + 1 : 0)
      if (left >= 30) text = text ? `${text} ${truncateAtClause(s, left)}` : truncateAtClause(s, left)
    }
    break
  }
  if (!text) return closing
  return closing ? `${text} ${closing}` : text
}

/**
 * True when the stored "Tiêu đề SEO" was not typed by anyone: empty, or the
 * "<title> | Minh Việt Travel" the Admin used to save on its own when only
 * the description was filled. Such rows get the formula title instead.
 */
export function isAutoStoredSeoTitle(stored: string | null | undefined, title: string): boolean {
  const value = stored?.trim()
  if (!value) return true
  return value === `${title} | Minh Việt Travel` || value === `${title.trim()}${SEO_BRAND_SUFFIX}`
}
