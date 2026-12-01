import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { haiPhongContentSchema, haiPhongContentSeed } from '@/lib/hai-phong/hai-phong-content'

const allText = JSON.stringify(haiPhongContentSeed)

describe('Hải Phòng chuyên đề content (brief items 06-08)', () => {
  it('is valid against its schema', () => {
    expect(() => haiPhongContentSchema.parse(haiPhongContentSeed)).not.toThrow()
  })

  it('publishes no internal price estimates', () => {
    expect(allText).not.toMatch(/\d{1,3}([.,]\d{3})+\s*(đ|vnđ|đồng)|\d+([.,]\d+)?\s*triệu/i)
  })

  it('never claims a city authority as partner or sponsor', () => {
    expect(allText).not.toMatch(/\bSở\b|UBND|Ủy ban nhân dân/)
  })

  it('has the three routes the brief asks for, with real image files', () => {
    expect(haiPhongContentSeed.routes.items.map((r) => r.title)).toEqual([
      'Di sản & văn hóa',
      'Phố cảng & ẩm thực',
      'Biển đảo & nghỉ dưỡng',
    ])
    const images = [
      haiPhongContentSeed.hero.image,
      haiPhongContentSeed.teaser.image,
      ...haiPhongContentSeed.routes.items.flatMap((r) => [r.image, ...r.gallery]),
      ...haiPhongContentSeed.itineraries.items.map((t) => t.image),
    ]
    for (const image of images) expect(existsSync(join(process.cwd(), 'public', image.src))).toBe(true)
  })
})
