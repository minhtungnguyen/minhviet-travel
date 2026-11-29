import { describe, expect, it } from 'vitest'
import { isoToVnLocal, joinBody, parseLines, splitBody, textToBlocks, vnLocalToIso } from '@/lib/deals/deal-form-codec'
import { articleBodySchema } from '@/modules/content/schemas/content.schema'
import { SEED_DEALS } from '@/lib/deals/deal-seed'

describe('deal form codec', () => {
  it('turns plain text into valid blocks', () => {
    const blocks = textToBlocks('Mở đầu dòng 1\ndòng 2\n\n## Gồm\n- Vé\n- Phòng\n\n! Gọi ngay')
    expect(blocks).toEqual([
      { type: 'paragraph', text: 'Mở đầu dòng 1 dòng 2' },
      { type: 'heading', level: 2, text: 'Gồm' },
      { type: 'list', ordered: false, items: ['Vé', 'Phòng'] },
      { type: 'callout', tone: 'tip', text: 'Gọi ngay' },
    ])
    expect(articleBodySchema.safeParse(blocks).success).toBe(true)
  })

  it('round-trips the sample bodies and keeps blocks text cannot express', () => {
    for (const seed of SEED_DEALS) {
      const image = { type: 'image' as const, src: '/x.jpg', alt: 'x' }
      const { text, kept } = splitBody([...seed.body, image])
      expect(kept).toEqual([image])
      expect(joinBody(text, kept)).toEqual([...seed.body, image])
    }
  })

  it('parses lines and converts Vietnam local time', () => {
    expect(parseLines('- a\n\n b \n• c')).toEqual(['a', 'b', 'c'])
    expect(vnLocalToIso('2026-12-20T23:59')).toBe('2026-12-20T16:59:00.000Z')
    expect(isoToVnLocal('2026-12-20T16:59:00.000Z')).toBe('2026-12-20T23:59')
    expect(vnLocalToIso('')).toBeUndefined()
  })
})
