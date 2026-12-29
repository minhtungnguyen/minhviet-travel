import { existsSync, readFileSync, statSync } from 'node:fs'
import { CONTENT_CATEGORY_PRESETS } from '@/constants/content'
import { HAI_PHONG_SECTIONS } from '@/lib/ai-marketing/draft'
import { describe, expect, it } from 'vitest'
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
    ]
    for (const image of images) expect(existsSync(join(process.cwd(), 'public', image.src))).toBe(true)
  })

  it('news slugs match the presets and seed 0074', () => {
    const { news, routes } = haiPhongContentSeed
    const children = CONTENT_CATEGORY_PRESETS.filter((c) => c.parentSlug === news.categorySlug)
    expect(children.map((c) => c.slug)).toEqual([...HAI_PHONG_SECTIONS])
    for (const r of routes.items) expect(children.map((c) => c.slug)).toContain(r.newsCategorySlug)
    const sql = readFileSync(join(process.cwd(), 'database/seeds/0074_content_categories_hai_phong.sql'), 'utf8')
    for (const c of children) {
      expect(sql).toContain(`('${c.slug}', '${c.name}', '${c.description}'`)
      expect(existsSync(join(process.cwd(), 'public', c.fallbackImage))).toBe(true)
    }
  })
})

it('decor boxes may be empty, and the block has no price or itinerary of its own', () => {
  const image = { src: '/images/decor/nha-hat-lon-3d.png', alt: 'Nhà hát Lớn' }
  const withOne = { ...haiPhongContentSeed, decor: { ...haiPhongContentSeed.decor, hero: { ...haiPhongContentSeed.decor.hero, image } } }
  expect(haiPhongContentSchema.parse(withOne).decor.hero.image).toEqual(image)
  expect(haiPhongContentSchema.safeParse({ ...withOne, decor: { ...withOne.decor, news: { ...withOne.decor.news, tilt: 90 } } }).success).toBe(false)
  expect(haiPhongContentSeed.hero.primaryCta.href).toBe('#hanh-trinh')
  expect('itineraries' in haiPhongContentSeed).toBe(false)
})

it('every default 3D picture is in public/, light, and can be emptied in Admin', () => {
  const { enabled, ...slots } = haiPhongContentSeed.decor
  expect(enabled).toBe(true)
  for (const slot of Object.values(slots)) {
    const file = `public${slot.image?.src}`
    expect(existsSync(file), file).toBe(true)
    expect(statSync(file).size, file).toBeLessThan(200_000)
  }
  const emptied = { ...haiPhongContentSeed, decor: { ...haiPhongContentSeed.decor, hero: { ...slots.hero, image: undefined } } }
  expect(haiPhongContentSchema.parse(emptied).decor.hero.image).toBeUndefined()
})
