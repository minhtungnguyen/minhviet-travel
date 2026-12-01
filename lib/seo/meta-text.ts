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
 * "<title> | Minh Việt Travel" when it fits in 60 characters; otherwise the
 * title alone (the brand still shows next to the URL in Google), cut at a
 * word if it is itself too long.
 */
export function buildSeoTitle(title: string | null | undefined, suffix: string = SEO_BRAND_SUFFIX, max: number = SEO_TITLE_MAX): string {
  const clean = cleanMetaText(title)
  if (!clean) return suffix.replace(/^\s*\|\s*/, '')
  const withSuffix = `${clean}${suffix}`
  if (Array.from(withSuffix).length <= max) return withSuffix
  return truncateAtWord(clean, max)
}

/** A summary cleaned and cut to 160 characters at a word boundary. */
export function buildMetaDescription(text: string | null | undefined, max: number = SEO_DESCRIPTION_MAX): string {
  return truncateAtWord(cleanMetaText(text), max)
}
