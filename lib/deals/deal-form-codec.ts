import type { ArticleBlock } from '@/modules/content/schemas/content.schema'

/**
 * Plain-text ↔ article blocks for the Admin → Ưu đãi form, so staff write
 * the promotion like a short post:
 *
 *   ## Tiêu đề mục        → heading
 *   - gạch đầu dòng       → list item (consecutive lines = one list)
 *   ! ghi chú             → highlighted note (callout)
 *   anything else         → paragraph (blank line separates paragraphs)
 *
 * Blocks the text format cannot express (images, gallery, FAQ, CTA) are
 * kept untouched and appended after the text (see splitBody / joinBody).
 */

const TEXT_TYPES = new Set(['paragraph', 'heading', 'list', 'callout'])

export function splitBody(blocks: ArticleBlock[]): { text: string; kept: ArticleBlock[] } {
  const parts: string[] = []
  const kept: ArticleBlock[] = []
  for (const block of blocks) {
    if (!TEXT_TYPES.has(block.type)) {
      kept.push(block)
      continue
    }
    if (block.type === 'paragraph') parts.push(block.text)
    else if (block.type === 'heading') parts.push(`## ${block.text}`)
    else if (block.type === 'list') parts.push(block.items.map((item) => `- ${item}`).join('\n'))
    else if (block.type === 'callout') parts.push(`! ${block.text}`)
  }
  return { text: parts.join('\n\n'), kept }
}

export function textToBlocks(text: string): ArticleBlock[] {
  const blocks: ArticleBlock[] = []
  let paragraph: string[] = []
  let list: string[] = []
  const flushParagraph = () => {
    if (paragraph.length) blocks.push({ type: 'paragraph', text: paragraph.join(' ') })
    paragraph = []
  }
  const flushList = () => {
    if (list.length) blocks.push({ type: 'list', ordered: false, items: list })
    list = []
  }
  for (const raw of text.replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trim()
    if (!line) {
      flushParagraph()
      flushList()
    } else if (line.startsWith('## ')) {
      flushParagraph()
      flushList()
      blocks.push({ type: 'heading', level: 2, text: line.slice(3).trim() })
    } else if (/^[-•*]\s+/.test(line)) {
      flushParagraph()
      list.push(line.replace(/^[-•*]\s+/, ''))
    } else if (line.startsWith('! ')) {
      flushParagraph()
      flushList()
      blocks.push({ type: 'callout', tone: 'tip', text: line.slice(2).trim() })
    } else {
      flushList()
      paragraph.push(line)
    }
  }
  flushParagraph()
  flushList()
  return blocks
}

export function joinBody(text: string, kept: ArticleBlock[]): ArticleBlock[] {
  return [...textToBlocks(text), ...kept]
}

/** One entry per non-empty line. */
export function parseLines(text: string): string[] {
  return text
    .split('\n')
    .map((l) => l.replace(/^[-•*]\s+/, '').trim())
    .filter(Boolean)
}

/** <input type="datetime-local"> works in Vietnam time (UTC+7, no DST). */
export function isoToVnLocal(iso: string | undefined | null): string {
  if (!iso) return ''
  const d = new Date(new Date(iso).getTime() + 7 * 3600 * 1000)
  return d.toISOString().slice(0, 16)
}

export function vnLocalToIso(value: string): string | undefined {
  if (!value) return undefined
  const d = new Date(`${value}:00+07:00`)
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString()
}
