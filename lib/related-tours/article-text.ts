import type { ArticleBlock } from '@/modules/content/schemas/content.schema'

/** What the story itself says: headings, paragraphs and lists, without buttons, sources or closing notes. */
export function articlePlainText(blocks: ArticleBlock[]): string {
  const out: string[] = []
  for (const b of blocks) {
    if (b.type === 'heading' && b.text.trim().toLowerCase() === 'nguồn tham khảo') break
    if (b.type === 'heading' || b.type === 'paragraph') out.push(b.text)
    if (b.type === 'list') out.push(...b.items)
  }
  return out.join('\n')
}
