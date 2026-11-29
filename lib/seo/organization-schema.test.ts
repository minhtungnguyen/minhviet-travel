import { describe, expect, it } from 'vitest'
import { buildTravelAgencySchema, legalNameOnly } from '@/lib/seo/organization-schema'
import { SITE_INFO_FALLBACK } from '@/lib/site-info/site-info'

describe('buildTravelAgencySchema', () => {
  it('uses the brand as name, the company as legalName, and the confirmed address', () => {
    const schema = buildTravelAgencySchema(SITE_INFO_FALLBACK)
    expect(schema.name).toBe('Minh Việt Travel')
    expect(schema.legalName).toBe('Công ty Cổ phần Thương mại và Dịch vụ Du lịch Minh Việt')
    expect(schema.address.streetAddress).toContain('Phòng 304')
    expect(schema.address.streetAddress).not.toContain('Ngô Quyền')
    expect(schema.areaServed.map((a) => a.name)).toEqual(['Hải Phòng', 'Duyên hải Bắc Bộ', 'Việt Nam'])
    expect('geo' in schema).toBe(false)
  })

  it('adds GPS and de-duplicated profiles when set', () => {
    const schema = buildTravelAgencySchema({
      ...SITE_INFO_FALLBACK,
      geo: { latitude: 20.84, longitude: 106.69 },
      tiktokUrl: 'https://www.tiktok.com/@mv',
      googleBusinessUrl: 'https://g.page/mv',
    })
    expect(schema.geo).toEqual({ '@type': 'GeoCoordinates', latitude: 20.84, longitude: 106.69 })
    expect(schema.sameAs).toContain('https://www.tiktok.com/@mv')
    expect(new Set(schema.sameAs).size).toBe(schema.sameAs.length)
  })

  it('legalNameOnly strips the brand in brackets', () => {
    expect(legalNameOnly('A B (C)')).toBe('A B')
    expect(legalNameOnly('A B')).toBe('A B')
  })
})
