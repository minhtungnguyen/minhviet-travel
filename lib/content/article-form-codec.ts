import { ARTICLE_TEXT_LIMITS, type ArticleBlock } from '@/modules/content/schemas/content.schema'

/**
 * Plain-text ↔ article blocks for Admin → Tin tức. Staff write a post the
 * way they would in Zalo or Word:
 *
 *   ## Tiêu đề mục        → heading (### = sub-heading)
 *   - gạch đầu dòng       → list item (consecutive lines = one list)
 *   1. bước 1             → numbered list
 *   ! ghi chú             → highlighted note (callout)
 *   > trích dẫn           → quote
 *   anything else         → paragraph (blank line separates paragraphs)
 *
 * Blocks the text cannot express (image, gallery, FAQ, CTA) stay in the
 * text as a marker line such as `[[#1 Ảnh: Đoàn khách tại Đà Nẵng]]`, so
 * they keep their place. Deleting the marker line removes the block.
 *
 * The "Nguồn tham khảo" list at the end of an article (the convention of
 * lib/content/seed-articles.ts) is edited in its own field.
 */

export const SOURCES_HEADING = 'Nguồn tham khảo'

const MARKER = /^\[\[#(\d+)[^\]]*\]\]$/

function describe(block: ArticleBlock): string {
  switch (block.type) {
    case 'image':
      return `Ảnh: ${block.alt}`
    case 'gallery':
      return `Bộ ${block.images.length} ảnh${block.caption ? `: ${block.caption}` : ''}`
    case 'faq':
      return `Hỏi đáp: ${block.title ?? `${block.items.length} câu`}`
    case 'cta':
      return `Nút kêu gọi: ${block.title}`
    default:
      return block.type
  }
}

export function markerFor(index: number, block: ArticleBlock): string {
  return `[[#${index + 1} ${describe(block).replace(/[[\]\n]/g, ' ').slice(0, 80)}]]`
}

export type SplitArticleBody = {
  text: string
  /** Non-text blocks, referenced from the text by `[[#n …]]` (1-based). */
  kept: ArticleBlock[]
  /** One line per source, "Tên nguồn: https://…". */
  sources: string
}

/**
 * Join lines with spaces into pieces of at most `max` characters, breaking
 * between lines first, then between sentences, then between words. Text
 * is never cut or dropped.
 */
export function chunkLines(lines: string[], max: number): string[] {
  const pieces: string[] = []
  for (const line of lines) {
    if (line.length <= max) {
      pieces.push(line)
      continue
    }
    for (const sentence of line.split(/(?<=[.!?…])\s+/)) {
      if (sentence.length <= max) {
        pieces.push(sentence)
        continue
      }
      let rest = sentence
      while (rest.length > max) {
        const cut = rest.lastIndexOf(' ', max)
        const at = cut > max / 2 ? cut : max
        pieces.push(rest.slice(0, at).trimEnd())
        rest = rest.slice(at).trimStart()
      }
      if (rest) pieces.push(rest)
    }
  }
  const out: string[] = []
  let current = ''
  for (const piece of pieces) {
    if (!current) current = piece
    else if (current.length + 1 + piece.length <= max) current += ` ${piece}`
    else {
      out.push(current)
      current = piece
    }
  }
  if (current) out.push(current)
  return out
}

export function splitArticleBody(blocks: ArticleBlock[]): SplitArticleBody {
  let content = blocks
  let sources = ''
  const n = blocks.length
  if (n >= 2) {
    const heading = blocks[n - 2]
    const list = blocks[n - 1]
    if (heading.type === 'heading' && heading.text.trim().toLowerCase() === SOURCES_HEADING.toLowerCase() && list.type === 'list') {
      sources = list.items.join('\n')
      content = blocks.slice(0, n - 2)
    }
  }

  const parts: string[] = []
  const kept: ArticleBlock[] = []
  for (const block of content) {
    switch (block.type) {
      case 'paragraph':
        parts.push(block.text)
        break
      case 'heading':
        parts.push(`${block.level === 3 ? '###' : '##'} ${block.text}`)
        break
      case 'list':
        parts.push(block.items.map((item, i) => (block.ordered ? `${i + 1}. ${item}` : `- ${item}`)).join('\n'))
        break
      case 'callout':
        parts.push(`! ${block.text}`)
        break
      case 'quote':
        // A cite cannot be written in the text: keep the block as-is.
        if (block.cite) {
          parts.push(markerFor(kept.length, block))
          kept.push(block)
        } else parts.push(`> ${block.text}`)
        break
      default:
        parts.push(markerFor(kept.length, block))
        kept.push(block)
    }
  }
  return { text: parts.join('\n\n'), kept, sources }
}

export function textToArticleBlocks(text: string, kept: ArticleBlock[] = []): ArticleBlock[] {
  const blocks: ArticleBlock[] = []
  let paragraph: string[] = []
  let list: { ordered: boolean; items: string[] } | null = null
  let quote: string[] = []
  // A long pasted text (Facebook, Word) often has no blank lines: its lines
  // would join into one paragraph over the limit and block saving. Split it
  // into several paragraphs instead; no word is dropped.
  const flushParagraph = () => {
    for (const part of chunkLines(paragraph, ARTICLE_TEXT_LIMITS.paragraph)) blocks.push({ type: 'paragraph', text: part })
    paragraph = []
  }
  const flushList = () => {
    const items = list?.items ?? []
    for (let i = 0; i < items.length; i += ARTICLE_TEXT_LIMITS.listItems) {
      blocks.push({ type: 'list', ordered: list!.ordered, items: items.slice(i, i + ARTICLE_TEXT_LIMITS.listItems) })
    }
    list = null
  }
  const flushQuote = () => {
    for (const part of chunkLines(quote, ARTICLE_TEXT_LIMITS.quote)) blocks.push({ type: 'quote', text: part })
    quote = []
  }
  const flushAll = () => {
    flushParagraph()
    flushList()
    flushQuote()
  }
  const used = new Set<number>()

  for (const raw of text.replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trim()
    const marker = MARKER.exec(line)
    if (!line) {
      flushAll()
    } else if (marker) {
      flushAll()
      const index = Number(marker[1]) - 1
      const block = kept[index]
      if (block && !used.has(index)) {
        used.add(index)
        blocks.push(block)
      }
    } else if (/^#{1,3}\s+/.test(line)) {
      flushAll()
      const level = line.startsWith('###') ? 3 : 2
      blocks.push({ type: 'heading', level, text: line.replace(/^#{1,3}\s+/, '').trim() })
    } else if (/^[-•*]\s+/.test(line) || /^\d+[.)]\s+/.test(line)) {
      flushParagraph()
      flushQuote()
      const ordered = /^\d+[.)]\s+/.test(line)
      if (list && list.ordered !== ordered) flushList()
      if (!list) list = { ordered, items: [] }
      list.items.push(line.replace(ordered ? /^\d+[.)]\s+/ : /^[-•*]\s+/, '').trim())
    } else if (line.startsWith('! ')) {
      flushAll()
      blocks.push({ type: 'callout', tone: 'tip', text: line.slice(2).trim() })
    } else if (line.startsWith('> ')) {
      flushParagraph()
      flushList()
      quote.push(line.slice(2).trim())
    } else {
      flushList()
      flushQuote()
      paragraph.push(line)
    }
  }
  flushAll()
  return blocks
}

export function parseSourceLines(sources: string): string[] {
  return sources
    .split('\n')
    .map((l) => l.replace(/^[-•*]\s+/, '').trim())
    .filter(Boolean)
}

export function joinArticleBody(text: string, kept: ArticleBlock[], sources: string): ArticleBlock[] {
  const blocks = textToArticleBlocks(text, kept)
  const items = parseSourceLines(sources)
  if (items.length) {
    blocks.push({ type: 'heading', level: 2, text: SOURCES_HEADING }, { type: 'list', ordered: false, items })
  }
  return blocks
}

export { isoToVnLocal, vnLocalToIso } from '@/lib/deals/deal-form-codec'
