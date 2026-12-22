import { describe, expect, it } from 'vitest'
import { isoToVnLocal, parseLines, vnLocalToIso } from '@/lib/deals/deal-form-codec'
import { joinArticleBody, splitDealBody } from '@/lib/content/article-form-codec'
import type { ArticleBlock } from '@/modules/content/schemas/content.schema'
import { SEED_DEALS } from '@/lib/deals/deal-seed'

describe('deal form codec', () => {
  it('keeps every sample body, and photos stay where they were in the text', () => {
    const image: ArticleBlock = { type: 'image', src: '/x.jpg', alt: 'x' }
    for (const seed of SEED_DEALS) {
      const body = [seed.body[0], image, ...seed.body.slice(1)]
      const { text, kept } = splitDealBody(body)
      expect(joinArticleBody(text, kept, '')).toEqual(body)
    }
  })

  it('keeps a "Nguồn tham khảo" list in the text: the deal form has no separate field for it', () => {
    const body: ArticleBlock[] = [
      { type: 'paragraph', text: 'Mở bài.' },
      { type: 'heading', level: 2, text: 'Nguồn tham khảo' },
      { type: 'list', ordered: false, items: ['VNA: https://www.vietnamairlines.com'] },
    ]
    const { text, kept } = splitDealBody(body)
    expect(text).toContain('Nguồn tham khảo')
    expect(joinArticleBody(text, kept, '')).toEqual(body)
  })

  it('parses lines and converts Vietnam local time', () => {
    expect(parseLines('- a\n\n b \n• c')).toEqual(['a', 'b', 'c'])
    expect(vnLocalToIso('2026-12-20T23:59')).toBe('2026-12-20T16:59:00.000Z')
    expect(isoToVnLocal('2026-12-20T16:59:00.000Z')).toBe('2026-12-20T23:59')
    expect(vnLocalToIso('')).toBeUndefined()
  })
})
