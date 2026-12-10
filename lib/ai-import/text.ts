/**
 * Text helpers shared by extraction (server) and checks (pure, tested).
 */

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }

function decodeEntities(text: string) {
  return text.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === '#') {
      const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10)
      return Number.isFinite(n) ? String.fromCodePoint(n) : match
    }
    return ENTITIES[code.toLowerCase()] ?? match
  })
}

/**
 * mammoth HTML → readable text. Table rows become "a | b | c" lines so the
 * model (and the reviewer) still sees which price belongs to which date.
 */
export function htmlToPlainText(html: string): string {
  const text = html
    .replace(/<img[^>]*>/gi, '')
    // Paragraphs inside one table cell stay on the cell's line ("03/11/2026 / 10/11/2026").
    .replace(/<(td|th)([^>]*)>([\s\S]*?)<\/\1>/gi, (_m, tag: string, attrs: string, inner: string) => {
      const flat = inner
        .replace(/<\/p>\s*<p[^>]*>/gi, ' / ')
        .replace(/<br\s*\/?>/gi, ' / ')
        .replace(/<\/?(p|strong|em|b|i|u|span|a)[^>]*>/gi, '')
      return `<${tag}${attrs}>${flat}</${tag}>`
    })
    .replace(/<\/(td|th)>\s*<(td|th)[^>]*>/gi, ' | ')
    .replace(/<\/tr>/gi, '\n')
    .replace(/<li[^>]*>/gi, '- ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|h[1-6]|li|table|div)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
  return decodeEntities(text)
    .split('\n')
    .map((line) => line.replace(/[ \t\u00a0]+/g, ' ').trim().replace(/^\|\s*/, '').replace(/\s*\|$/, ''))
    .filter((line, i, all) => line !== '' || (i > 0 && all[i - 1] !== ''))
    .join('\n')
    .trim()
}

/** Lower case, NFC, one space, unified dashes and quotes: how quotes are compared with the file. */
export function normalizeForSearch(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[–—−]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s*\|\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Same as normalizeForSearch, also without Vietnamese accents (OCR-ish text in PDFs). */
export function foldAccents(text: string): string {
  return normalizeForSearch(text)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
}

/** "14.990.000đ", "14,990,000 VNĐ" → "14990000". */
export function digitsOnly(text: string): string {
  return text.replace(/\D/g, '')
}

/** "Chương trình Huế (1).DOCX" → "chuong-trinh-hue-1.docx": Storage keys stay ASCII. */
export function safeStorageName(name: string): string {
  const dot = name.lastIndexOf('.')
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, '') : ''
  const base =
    (dot > 0 ? name.slice(0, dot) : name)
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[đĐ]/g, 'd')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80) || 'file'
  return ext ? `${base}.${ext}` : base
}
