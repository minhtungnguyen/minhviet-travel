import { describe, expect, it } from 'vitest'
import { toursHubContentSchema, toursHubContentSeed } from '@/lib/tours-hub/tours-hub-content'
import { CMS_PAGES } from '@/lib/cms/page-registry'
import { siteMenuSeed } from '@/lib/site-menu/site-menu'

describe('/tours cổng chọn loại tour (work order mục I)', () => {
  it('seed is valid and registered in CMS as key `tours`', () => {
    expect(toursHubContentSchema.safeParse(toursHubContentSeed).success).toBe(true)
    expect(CMS_PAGES.tours.path).toBe('/tours')
  })

  it('has exactly three tour types, in the agreed order', () => {
    const g = toursHubContentSeed.groups
    expect([g.international.title, g.domestic.title, g.custom.title]).toEqual([
      'Tour ghép quốc tế',
      'Tour ghép trong nước',
      'Tour đoàn thiết kế riêng',
    ])
    expect(toursHubContentSeed.compare.columns).toEqual([g.international.title, g.domestic.title, g.custom.title])
  })

  it('lists the same group-tour audiences, in the same order, as menu Tour → Tour đoàn thiết kế riêng', () => {
    const tour = siteMenuSeed.main.items.find((i) => i.label === 'Tour')!
    const col = tour.columns.find((c) => c.heading === toursHubContentSeed.groups.custom.title)!
    expect(toursHubContentSeed.topics.items.map((t) => `${t.title} → ${t.href}`)).toEqual(col.links.map((l) => `${l.label} → ${l.href}`))
  })

  it('never says "cao cấp"', () => {
    expect(JSON.stringify(toursHubContentSeed).toLowerCase()).not.toContain('cao cấp')
  })
})
