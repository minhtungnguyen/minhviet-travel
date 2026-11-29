import { describe, expect, it } from 'vitest'
import { applyShowroomCms, showroomCmsSchema, showroomCmsSeed, toShowroomView } from '@/lib/showroom/cms-content'
import { SHOWROOM_CMS_PAGES } from '@/lib/showroom/cms-pages'

const kinds = ['combo', 've-vui-choi'] as const

describe('showroom CMS content', () => {
  it.each(kinds)('%s seed is valid, every product has a source and a known destination', (kind) => {
    const seed = showroomCmsSeed(kind)
    expect(showroomCmsSchema.safeParse(seed).success).toBe(true)
    const dests = new Set(seed.destinations.map((d) => d.slug))
    for (const p of seed.products) {
      expect(p.sources.length, p.slug).toBeGreaterThan(0)
      expect(dests.has(p.destinationSlug), p.slug).toBe(true)
    }
    expect(new Set(seed.products.map((p) => p.slug)).size).toBe(seed.products.length)
  })

  it('returns the seed when nothing is published', () => {
    const seed = showroomCmsSeed('combo')
    expect(applyShowroomCms(seed, []).content).toEqual(seed)
  })

  it('replaces a whole list as the page editor stores it (add, edit, delete)', () => {
    const seed = showroomCmsSeed('ve-vui-choi')
    const [first, ...rest] = seed.products
    const added = { ...first, slug: 'cong-vien-moi', title: 'Công viên mới' }
    const { content, rejected } = applyShowroomCms(seed, [{ sectionKey: 'products', blocks: [{ config: [{ ...rest[0], title: 'Tên đã sửa' }, added] }] }])
    expect(rejected).toEqual([])
    expect(content.products.map((p) => p.slug)).toEqual([rest[0].slug, 'cong-vien-moi'])
    expect(content.products[0].title).toBe('Tên đã sửa')
  })

  it('keeps the seed for a section that fails validation', () => {
    const seed = showroomCmsSeed('combo')
    const { content, rejected } = applyShowroomCms(seed, [{ sectionKey: 'products', blocks: [{ config: [{ slug: 'x' }] }] }])
    expect(content.products).toEqual(seed.products)
    expect(rejected).toHaveLength(1)
  })

  it('merges page text and drops products whose destination was removed', () => {
    const seed = showroomCmsSeed('ve-vui-choi')
    const keep = seed.destinations.filter((d) => d.slug !== 'cat-ba')
    const { content, rejected } = applyShowroomCms(seed, [
      { sectionKey: 'hero', blocks: [{ config: { titleLead: 'Tiêu đề mới' } }] },
      { sectionKey: 'destinations', blocks: [{ config: keep }] },
    ])
    const view = toShowroomView('ve-vui-choi', content)
    expect(view.page.hero.titleLead).toBe('Tiêu đề mới')
    expect(view.page.booking).toBeDefined()
    expect(view.catalog.products.some((p) => p.destinationSlug === 'cat-ba')).toBe(false)
    expect(rejected.length).toBeGreaterThan(0)
  })

  it('registers both tabs for the Admin page editor', () => {
    expect(Object.keys(SHOWROOM_CMS_PAGES)).toEqual(['combo', 've-vui-choi'])
    for (const def of Object.values(SHOWROOM_CMS_PAGES)) expect(def.schema.safeParse(def.seed).success).toBe(true)
  })
})
