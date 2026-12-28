import { ARTICLE_TEXT_LIMITS, type ArticleBlock, type ArticleImageLayout } from '@/modules/content/schemas/content.schema'
import { parseYouTubeUrl } from '@/modules/content/domain/external-media'
import { LAYOUT_LABELS } from '@/lib/content/article-images'

/**
 * Plain-text ↔ article blocks for Admin → Tin tức and Admin → Ưu đãi. Staff write a post the
 * way they would in Zalo or Word:
 *
 *   ## Tiêu đề mục        → heading (### = sub-heading)
 *   - gạch đầu dòng       → list item (consecutive lines = one list)
 *   1. bước 1             → numbered list
 *   ! ghi chú             → highlighted note (callout)
 *   > trích dẫn           → quote
 *   anything else         → paragraph (blank line separates paragraphs)
 *
 *   a YouTube link alone on its line → video
 *
 * Blocks the text cannot express (image, gallery, FAQ, CTA, video, FM, press) stay in the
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
      return `Nhóm ${block.images.length} ảnh, ${LAYOUT_LABELS[block.layout ?? 'auto'].label}${block.caption ? `: ${block.caption}` : ''}`
    case 'faq':
      return `Hỏi đáp: ${block.title ?? `${block.items.length} câu`}`
    case 'cta':
      return `Nút kêu gọi: ${block.title}`
    case 'video':
      return `Video YouTube: ${block.title || block.videoId}`
    case 'audio':
      return `Nghe FM: ${block.title}`
    case 'press':
      return `Báo chí: ${block.outlet}, ${block.title}`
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

/** Admin → Ưu đãi has no "Nguồn tham khảo" field: the list stays in the text. */
export function splitDealBody(blocks: ArticleBlock[]): BodyEdit {
  const { text, kept, sources } = splitArticleBody(blocks)
  if (!sources) return { text, kept }
  const list = sources.split('\n').map((s) => `- ${s}`).join('\n')
  return { text: [text, `## ${SOURCES_HEADING}`, list].filter(Boolean).join('\n\n'), kept }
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
    const video = /^\S+$/.test(line) ? parseYouTubeUrl(line) : null
    if (video) {
      flushAll()
      blocks.push({ type: 'video', ...video })
    } else if (!line) {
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

// ---------------------------------------------------------------------------
// Photo groups in the editor ("Ảnh trong bài" panel). All functions return a
// new text + kept list; the marker lines in the text stay the source of order.

export type ImageBlock = Extract<ArticleBlock, { type: 'image' }>
export type GalleryBlock = Extract<ArticleBlock, { type: 'gallery' }>
export type ImageEntry =
  | { kind: 'gallery'; keptIndex: number; block: GalleryBlock }
  /** One or more single photos next to each other (only blank lines between). */
  | { kind: 'images'; keptIndexes: number[]; blocks: ImageBlock[] }

export type BodyEdit = { text: string; kept: ArticleBlock[] }

function markerIndex(line: string): number | null {
  const m = MARKER.exec(line.trim())
  return m ? Number(m[1]) - 1 : null
}

/** Photo blocks in the order their marker lines appear in the text. */
export function imageEntries(text: string, kept: ArticleBlock[]): ImageEntry[] {
  const entries: ImageEntry[] = []
  const seen = new Set<number>()
  let run: { keptIndexes: number[]; blocks: ImageBlock[] } | null = null
  const flush = () => {
    if (run) entries.push({ kind: 'images', ...run })
    run = null
  }
  for (const raw of text.replace(/\r\n/g, '\n').split('\n')) {
    if (!raw.trim()) continue
    const index = markerIndex(raw)
    const block = index === null || seen.has(index) ? undefined : kept[index]
    if (index !== null && block) seen.add(index)
    if (block?.type === 'image') {
      if (!run) run = { keptIndexes: [], blocks: [] }
      run.keptIndexes.push(index as number)
      run.blocks.push(block)
      continue
    }
    flush()
    if (block?.type === 'gallery') entries.push({ kind: 'gallery', keptIndex: index as number, block })
  }
  flush()
  return entries
}

/** Replace the marker line of `keptIndex` with `lines` (none = delete it). */
function replaceMarker(text: string, keptIndex: number, lines: string[]): string {
  const all = text.replace(/\r\n/g, '\n').split('\n')
  const at = all.findIndex((line) => markerIndex(line) === keptIndex)
  if (at === -1) return text
  all.splice(at, 1, ...(lines.length ? [lines.join('\n\n')] : []))
  return all.join('\n').replace(/\n{3,}/g, '\n\n').trim()
}

/** Change one kept block (layout, caption…) and refresh its marker line's description. */
export function updateKeptBlock(edit: BodyEdit, keptIndex: number, block: ArticleBlock): BodyEdit {
  const kept = edit.kept.map((b, i) => (i === keptIndex ? block : b))
  return { kept, text: replaceMarker(edit.text, keptIndex, [markerFor(keptIndex, block)]) }
}

function toGalleryImage(block: ImageBlock): GalleryBlock['images'][number] {
  const image: GalleryBlock['images'][number] = { alt: block.alt }
  for (const key of ['mediaId', 'src', 'caption', 'width', 'height'] as const) if (block[key] !== undefined) Object.assign(image, { [key]: block[key] })
  return image
}

/** Single photos (≥2, in this order) → one group with a layout, at the place of the first photo. */
export function groupImages(edit: BodyEdit, keptIndexes: number[], layout: ArticleImageLayout, perRow?: 2 | 3): BodyEdit {
  const blocks = keptIndexes.map((i) => edit.kept[i]).filter((b): b is ImageBlock => b?.type === 'image')
  if (blocks.length < 2) return edit
  const gallery: GalleryBlock = { type: 'gallery', images: blocks.map(toGalleryImage), layout, ...(layout === 'row' && perRow ? { perRow } : {}) }
  const newIndex = edit.kept.length
  let text = replaceMarker(edit.text, keptIndexes[0], [markerFor(newIndex, gallery)])
  for (const i of keptIndexes.slice(1)) text = replaceMarker(text, i, [])
  return { text, kept: [...edit.kept, gallery] }
}

export type LinkBlock = Extract<ArticleBlock, { type: 'video' | 'audio' | 'press' }>
export type LinkEntry = { keptIndex: number; block: LinkBlock }

/** Video, FM and press blocks in the order their marker lines appear in the text. */
export function linkEntries(text: string, kept: ArticleBlock[]): LinkEntry[] {
  const indexes = new Set(text.split('\n').map(markerIndex).filter((i): i is number => i !== null))
  return [...indexes].flatMap((keptIndex) => {
    const block = kept[keptIndex]
    return block?.type === 'video' || block?.type === 'audio' || block?.type === 'press' ? [{ keptIndex, block }] : []
  })
}

/** Take a kept block out of the text. The kept list is not renumbered, so the other markers stay valid. */
export function removeKeptBlock(edit: BodyEdit, keptIndex: number): BodyEdit {
  return { ...edit, text: replaceMarker(edit.text, keptIndex, []) }
}

/** A group → its photos as single photos again, in place. */
export function ungroupImages(edit: BodyEdit, keptIndex: number): BodyEdit {
  const gallery = edit.kept[keptIndex]
  if (gallery?.type !== 'gallery') return edit
  const singles: ImageBlock[] = gallery.images.map((image) => ({ type: 'image', ...image }))
  const markers = singles.map((block, i) => markerFor(edit.kept.length + i, block))
  return { text: replaceMarker(edit.text, keptIndex, markers), kept: [...edit.kept, ...singles] }
}

/** Remove one photo from a group; a group left with one photo becomes a single photo. */
export function removeFromGroup(edit: BodyEdit, keptIndex: number, imageIndex: number): BodyEdit {
  const gallery = edit.kept[keptIndex]
  if (gallery?.type !== 'gallery') return edit
  const images = gallery.images.filter((_, i) => i !== imageIndex)
  if (images.length >= 2) return updateKeptBlock(edit, keptIndex, { ...gallery, images })
  const single: ImageBlock = { type: 'image', ...images[0] }
  return { text: replaceMarker(edit.text, keptIndex, [markerFor(edit.kept.length, single)]), kept: [...edit.kept, single] }
}

/** Move a photo one step left (-1) or right (+1) inside its group. */
export function moveInGroup(edit: BodyEdit, keptIndex: number, imageIndex: number, delta: -1 | 1): BodyEdit {
  const gallery = edit.kept[keptIndex]
  if (gallery?.type !== 'gallery') return edit
  const to = imageIndex + delta
  if (to < 0 || to >= gallery.images.length) return edit
  const images = [...gallery.images]
  ;[images[imageIndex], images[to]] = [images[to], images[imageIndex]]
  return updateKeptBlock(edit, keptIndex, { ...gallery, images })
}
