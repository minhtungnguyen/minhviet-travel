import { describe, expect, it } from 'vitest'
import { PARTNER_SEED, groupByCategory, homepagePartners, partnerInputSchema } from '@/lib/partners/partners'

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
