import { describe, expect, it } from 'vitest'
import { SITE_INFO_FALLBACK, buildSiteInfo, isDialable, toTel } from '@/lib/site-info/site-info'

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
