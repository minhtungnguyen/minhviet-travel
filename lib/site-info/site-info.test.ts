import { describe, expect, it } from 'vitest'
import { SITE_INFO_FALLBACK, buildSiteInfo, isDayMonthYear, isDialable, isPublicPdfUrl, toIsoDate, toTel } from '@/lib/site-info/site-info'

describe('toTel / isDialable', () => {
  it('turns Vietnamese display numbers into tel: values', () => {
    expect(toTel('0934 368 132')).toBe('+84934368132')
    expect(toTel('(0225) 662 7777')).toBe('+842256627777')
    expect(toTel('+84 934 368 132')).toBe('+84934368132')
  })

  it('rejects placeholders', () => {
    expect(isDialable('1900 xxxx')).toBe(false)
    expect(isDialable('0934 368 132')).toBe(true)
  })
})

describe('buildSiteInfo', () => {
  it('returns the fallback when nothing is set', () => {
    const { info, ignored } = buildSiteInfo({})
    expect(info).toEqual(SITE_INFO_FALLBACK)
    expect(ignored).toEqual([])
  })

  it('applies values from Admin', () => {
    const { info } = buildSiteInfo({
      'company.hotline': '0912 345 678',
      'company.address': 'Số 1 Lạch Tray, Hải Phòng',
      'stats.enterprise_clients': 80,
      'website.support_hours': '8:00 – 22:00',
    })
    expect(info.hotline).toEqual({ display: '0912 345 678', tel: '+84912345678' })
    expect(info.address).toBe('Số 1 Lạch Tray, Hải Phòng')
    expect(info.stats.enterpriseClients).toBe(80)
    expect(info.supportHours).toBe('8:00 – 22:00')
  })

  it('keeps the fallback for placeholder or wrong-typed values and reports them', () => {
    const { info, ignored } = buildSiteInfo({
      'company.hotline': '1900 xxxx',
      'company.email': 'not-an-email',
      'company.social_zalo': 'zalo.me/abc',
      'stats.partners': 'nhiều',
    })
    expect(info.hotline).toEqual(SITE_INFO_FALLBACK.hotline)
    expect(info.email).toBe(SITE_INFO_FALLBACK.email)
    expect(info.zaloChatUrl).toBe(SITE_INFO_FALLBACK.zaloChatUrl)
    expect(info.stats.partners).toBe(SITE_INFO_FALLBACK.stats.partners)
    expect(ignored.sort()).toEqual(['company.email', 'company.hotline', 'company.social_zalo', 'stats.partners'])
  })

  it('treats an empty required field as "not set" but an empty optional one as "hide"', () => {
    const { info } = buildSiteInfo({
      'company.hotline': '',
      'company.hotline_secondary': '',
      'company.landline': '  ',
      'company.zalo_group_url': '',
    })
    expect(info.hotline).toEqual(SITE_INFO_FALLBACK.hotline)
    expect(info.hotlineSecondary).toBeNull()
    expect(info.landline).toBeNull()
    expect(info.channels.map((c) => c.id)).not.toContain('zalo-cong-dong')
  })

  it('keeps the printed QR for an unchanged link and asks for a new one when the link changes', () => {
    const same = buildSiteInfo({ 'company.social_zalo': SITE_INFO_FALLBACK.zaloChatUrl }).info
    expect(same.channels.find((c) => c.id === 'zalo-tu-van')?.qr).toBe('/qr/zalo-tu-van.svg')

    const changed = buildSiteInfo({ 'company.social_zalo': 'https://zalo.me/0912345678' }).info
    const zalo = changed.channels.find((c) => c.id === 'zalo-tu-van')
    expect(zalo?.href).toBe('https://zalo.me/0912345678')
    expect(zalo?.qr).toBe('')
    expect(changed.zaloChatUrl).toBe('https://zalo.me/0912345678')
  })
})

describe('Đợt 1 settings', () => {
  it('reads Messenger, TikTok, GPS and areas served', () => {
    const { info, ignored } = buildSiteInfo({
      'company.messenger_url': 'https://m.me/minhviettravel',
      'company.social_tiktok': 'https://www.tiktok.com/@minhviettravel',
      'company.geo_coordinates': '20.8461, 106.6880',
      'company.area_served': 'Hải Phòng, Quảng Ninh; Việt Nam',
    })
    expect(ignored).toEqual([])
    expect(info.messengerUrl).toBe('https://m.me/minhviettravel')
    expect(info.geo).toEqual({ latitude: 20.8461, longitude: 106.688 })
    expect(info.areaServed).toEqual(['Hải Phòng', 'Quảng Ninh', 'Việt Nam'])
  })

  it('rejects a non-Messenger link and bad coordinates', () => {
    const { info, ignored } = buildSiteInfo({ 'company.messenger_url': 'https://example.com', 'company.geo_coordinates': '200, 300' })
    expect(info.messengerUrl).toBe('')
    expect(info.geo).toBeNull()
    expect(ignored.sort()).toEqual(['company.geo_coordinates', 'company.messenger_url'])
  })
})

describe('company facts (brief item 02)', () => {
  it('falls back to the confirmed milestones', () => {
    expect(SITE_INFO_FALLBACK.company.foundedDate).toBe('18/11/2013')
    expect(SITE_INFO_FALLBACK.company.brandSinceYear).toBe('2022')
    expect(SITE_INFO_FALLBACK.company.travelLicenseDate).toBe('08/07/2022')
    expect(SITE_INFO_FALLBACK.company.capabilityProfileUrl).toBe('/ho-so-nang-luc/ho-so-nang-luc-minh-viet-travel.pdf')
  })

  it('validates dates', () => {
    expect(isDayMonthYear('18/11/2013')).toBe(true)
    expect(isDayMonthYear('31/02/2022')).toBe(false)
    expect(isDayMonthYear('2013')).toBe(false)
    expect(toIsoDate('8/7/2022')).toBe('2022-07-08')
  })

  it('accepts only public PDFs for the company profile', () => {
    expect(isPublicPdfUrl('/ho-so-nang-luc-minh-viet.pdf')).toBe(true)
    expect(isPublicPdfUrl('https://gajwusxhdnnzrzfvygts.supabase.co/storage/v1/object/public/media/hsnl.pdf')).toBe(true)
    expect(isPublicPdfUrl('https://drive.google.com/file/d/abc/view')).toBe(false)
    expect(isPublicPdfUrl('https://drive.google.com/x/hsnl.pdf')).toBe(false)
    expect(isPublicPdfUrl('http://example.com/hsnl.pdf')).toBe(false)
    expect(isPublicPdfUrl('/giay-phep.jpg')).toBe(false)
    expect(isPublicPdfUrl('//evil.example/hsnl.pdf')).toBe(false)
  })

  it('reads Admin values and ignores bad ones', () => {
    const { info, ignored } = buildSiteInfo({
      'company.founded_date': '18-11-2013',
      'company.brand_since_year': 'năm 2022',
      'company.travel_license_date': '',
      'company.capability_profile_url': 'https://drive.google.com/file/d/abc/view',
    })
    expect(info.company.foundedDate).toBe('18-11-2013')
    expect(info.company.brandSinceYear).toBe('2022')
    expect(info.company.travelLicenseDate).toBe('')
    expect(info.company.capabilityProfileUrl).toBe('/ho-so-nang-luc/ho-so-nang-luc-minh-viet-travel.pdf')
    expect(ignored.sort()).toEqual(['company.brand_since_year', 'company.capability_profile_url'])
  })
})

describe('defaultOgImage (ảnh chia sẻ mặc định)', () => {
  it('defaults to empty so the site draws its own brand card', () => {
    expect(buildSiteInfo({}).info.defaultOgImage).toBe('')
  })
  it('accepts an https link or a /public path', () => {
    expect(buildSiteInfo({ 'seo.default_og_image': 'https://x.supabase.co/storage/v1/object/public/media-public/og.jpg' }).info.defaultOgImage).toContain('og.jpg')
    expect(buildSiteInfo({ 'seo.default_og_image': '/images/og.jpg' }).info.defaultOgImage).toBe('/images/og.jpg')
  })
  it('ignores junk values', () => {
    expect(buildSiteInfo({ 'seo.default_og_image': 'javascript:alert(1)' }).info.defaultOgImage).toBe('')
    expect(buildSiteInfo({ 'seo.default_og_image': 'og.jpg' }).info.defaultOgImage).toBe('')
  })
})
