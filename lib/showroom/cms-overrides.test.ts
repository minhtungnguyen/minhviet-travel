import { describe, expect, it } from 'vitest'
import { applyShowroomOverrides } from '@/lib/showroom/cms-overrides'
import { showroomCatalogSchema } from '@/lib/showroom/schema'
import { comboCatalogSeed } from '@/lib/showroom/combo-catalog'
import { ticketCatalogSeed } from '@/lib/showroom/ticket-catalog'

const seed = showroomCatalogSchema.parse({
  destinations: [
    { slug: 'cat-ba', name: 'Cát Bà', region: 'Hải Phòng', tagline: 'Đảo ngọc', order: 1 },
  ],
  products: [
    {
      slug: 'cap-treo',
      title: 'Cáp treo',
      destinationSlug: 'cat-ba',
      badge: 'Cáp treo',
      summary: 'Tóm tắt',
      highlights: ['A'],
      order: 1,
    },
  ],
})

const newProduct = {
  slug: 'kayak',
  title: 'Kayak Lan Hạ',
  destinationSlug: 'cat-ba',
  badge: 'Trải nghiệm',
  summary: 'Chèo kayak',
  highlights: ['B'],
  order: 2,
}

describe('applyShowroomOverrides', () => {
  it('returns the seed unchanged when there are no sections', () => {
    const { catalog, rejected } = applyShowroomOverrides(seed, [])
    expect(catalog).toEqual(seed)
    expect(rejected).toEqual([])
  })

  it('adds a new product and replaces one with the same slug', () => {
    const { catalog } = applyShowroomOverrides(seed, [
      {
        sectionKey: 'products',
        blocks: [{ config: newProduct }, { config: { ...newProduct, slug: 'cap-treo', title: 'Cáp treo mới' } }],
      },
    ])
    expect(catalog.products.map((p) => p.slug).sort()).toEqual(['cap-treo', 'kayak'])
    expect(catalog.products.find((p) => p.slug === 'cap-treo')?.title).toBe('Cáp treo mới')
  })

  it('removes a slug with { remove: true }', () => {
    const { catalog } = applyShowroomOverrides(seed, [
      { sectionKey: 'products', blocks: [{ config: { slug: 'cap-treo', remove: true } }] },
    ])
    expect(catalog.products).toEqual([])
  })

  it('skips invalid blocks and reports them', () => {
    const { catalog, rejected } = applyShowroomOverrides(seed, [
      { sectionKey: 'products', blocks: [{ config: { slug: 'Bad Slug', title: '' } }] },
    ])
    expect(catalog.products).toHaveLength(1)
    expect(rejected).toHaveLength(1)
  })

  it('drops products whose destination does not exist', () => {
    const { catalog, rejected } = applyShowroomOverrides(seed, [
      { sectionKey: 'products', blocks: [{ config: { ...newProduct, destinationSlug: 'khong-co' } }] },
    ])
    expect(catalog.products.map((p) => p.slug)).toEqual(['cap-treo'])
    expect(rejected[0]?.reason).toContain('khong-co')
  })
})

describe('code seeds', () => {
  for (const [name, raw] of [
    ['combo', comboCatalogSeed],
    ['ve-vui-choi', ticketCatalogSeed],
  ] as const) {
    it(`${name} seed is valid, slugs are unique and every product has a source`, () => {
      const catalog = showroomCatalogSchema.parse(raw)
      const slugs = catalog.products.map((p) => p.slug)
      expect(new Set(slugs).size).toBe(slugs.length)
      const destinations = new Set(catalog.destinations.map((d) => d.slug))
      for (const product of catalog.products) {
        expect(destinations.has(product.destinationSlug)).toBe(true)
        expect(product.sources.length).toBeGreaterThan(0)
      }
    })
  }
})
