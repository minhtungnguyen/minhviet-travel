import { describe, expect, it } from 'vitest'
import { PARTNER_SEED, fullRowGrid, groupByCategory, homepagePartners, logosFirst, partnerInputSchema } from '@/lib/partners/partners'

describe('partners', () => {
  it('interleaves homepage partners by category', () => {
    const home = homepagePartners(PARTNER_SEED)
    expect(home[0].category).toBe('AIRLINE')
    expect(home[1].category).toBe('HOTEL')
    expect(home.every((p) => p.showOnHome)).toBe(true)
  })
  it('groups every partner under its category', () => {
    const total = groupByCategory(PARTNER_SEED).reduce((n, g) => n + g.partners.length, 0)
    expect(total).toBe(PARTNER_SEED.length)
  })
  it('validates links', () => {
    expect(partnerInputSchema.safeParse({ name: 'A', category: 'HOTEL', logoUrl: 'logo.png' }).success).toBe(false)
    expect(partnerInputSchema.safeParse({ name: 'A', category: 'HOTEL', websiteUrl: 'javascript:x' }).success).toBe(false)
    expect(partnerInputSchema.safeParse({ name: 'A', category: 'HOTEL', logoUrl: '/logos/a.svg', websiteUrl: 'https://a.vn' }).success).toBe(true)
  })
})

describe('fullRowGrid', () => {
  it('drops the odd logos instead of starting a half row', () => {
    expect(fullRowGrid(11, 5, 2)).toEqual({ columns: 5, visible: 10 })
    expect(fullRowGrid(9, 5, 2)).toEqual({ columns: 5, visible: 5 })
    expect(fullRowGrid(13, 6, 2)).toEqual({ columns: 6, visible: 12 })
    expect(fullRowGrid(13, 3, 3)).toEqual({ columns: 3, visible: 9 })
  })
  it('caps at the row limit', () => {
    expect(fullRowGrid(30, 6, 2)).toEqual({ columns: 6, visible: 12 })
  })
  it('keeps a short single row whole', () => {
    expect(fullRowGrid(4, 6, 2)).toEqual({ columns: 4, visible: 4 })
    expect(fullRowGrid(0, 6, 2)).toEqual({ columns: 6, visible: 0 })
  })
  it('puts partners with a logo first', () => {
    const list = logosFirst([{ ...PARTNER_SEED[0], logoUrl: null }, { ...PARTNER_SEED[1], logoUrl: '/a.svg' }])
    expect(list[0].logoUrl).toBe('/a.svg')
  })
})
