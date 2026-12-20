import { describe, expect, it } from 'vitest'
import { toursHubContentSchema, toursHubContentSeed } from '@/lib/tours-hub/tours-hub-content'
import { CMS_PAGES } from '@/lib/cms/page-registry'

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
    expect(g.custom.cta.href).toBe('/tour-thiet-ke')
    expect(g.custom.secondaryCta.href).toBe('/mice')
  })

  it('never says "cao cấp"', () => {
    expect(JSON.stringify(toursHubContentSeed).toLowerCase()).not.toContain('cao cấp')
  })
})
