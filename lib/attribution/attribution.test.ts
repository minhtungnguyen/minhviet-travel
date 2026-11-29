import { describe, expect, it } from 'vitest'
import { classifyTouch, mergeAttribution, parseAttribution, type Touch } from '@/lib/attribution/attribution'
import { contactChannelForLink } from '@/lib/attribution/contact-click-listener'

const SITE = 'https://www.minhviettravel.com'
const channel = (url: string, referrer?: string) => classifyTouch({ url, referrer })?.channel ?? null

describe('classifyTouch', () => {
  it('reads utm_source first', () => {
    expect(channel(`${SITE}/tour/x?utm_source=tiktok&utm_campaign=tet`)).toBe('tiktok')
    expect(channel(`${SITE}/?utm_source=facebook&utm_medium=social`)).toBe('facebook')
    expect(channel(`${SITE}/?utm_source=fb`)).toBe('facebook')
    expect(channel(`${SITE}/?utm_source=zalo_oa`)).toBe('zalo')
    expect(channel(`${SITE}/?utm_source=google&utm_medium=cpc`)).toBe('google_search')
    expect(channel(`${SITE}/?utm_source=google&utm_medium=maps`)).toBe('google_maps')
    expect(channel(`${SITE}/?utm_source=gmb`)).toBe('google_maps')
    expect(channel(`${SITE}/?utm_source=newsletter`)).toBe('other')
  })

  it('falls back to click ids', () => {
    expect(channel(`${SITE}/?gclid=abc`)).toBe('google_search')
    expect(classifyTouch({ url: `${SITE}/?gclid=abc` })?.medium).toBe('cpc')
    expect(channel(`${SITE}/?fbclid=abc`)).toBe('facebook')
    expect(channel(`${SITE}/?ttclid=abc`)).toBe('tiktok')
    expect(channel(`${SITE}/?zarsrc=30`)).toBe('zalo')
  })

  it('then the referrer', () => {
    expect(channel(`${SITE}/`, 'https://www.google.com/')).toBe('google_search')
    expect(channel(`${SITE}/`, 'https://www.google.com.vn/')).toBe('google_search')
    expect(channel(`${SITE}/`, 'https://www.google.com/maps/place/x')).toBe('google_maps')
    expect(channel(`${SITE}/`, 'https://maps.app.goo.gl/abc')).toBe('google_maps')
    expect(channel(`${SITE}/`, 'https://l.facebook.com/')).toBe('facebook')
    expect(channel(`${SITE}/`, 'https://chat.zalo.me/')).toBe('zalo')
    expect(channel(`${SITE}/`, 'https://www.tiktok.com/')).toBe('tiktok')
    expect(channel(`${SITE}/`, 'https://bing.com/')).toBe('other')
    expect(channel(`${SITE}/`)).toBe('direct')
  })

  it('ignores internal navigation without tags', () => {
    expect(classifyTouch({ url: `${SITE}/tours`, referrer: `${SITE}/` })).toBeNull()
    expect(channel(`${SITE}/tours?utm_source=zalo`, `${SITE}/`)).toBe('zalo')
  })
})

const touch = (channel: Touch['channel'], at: string): Touch => ({ channel, at })

describe('mergeAttribution', () => {
  const now = new Date('2026-12-10T00:00:00Z')

  it('keeps the first touch and moves the last', () => {
    const stored = { first: touch('tiktok', '2026-12-01T00:00:00Z'), last: touch('tiktok', '2026-12-01T00:00:00Z') }
    const merged = mergeAttribution(stored, touch('google_search', now.toISOString()), now)
    expect(merged?.first.channel).toBe('tiktok')
    expect(merged?.last.channel).toBe('google_search')
  })

  it('does not let a direct visit hide a real channel', () => {
    const stored = { first: touch('facebook', '2026-12-01T00:00:00Z'), last: touch('facebook', '2026-12-01T00:00:00Z') }
    expect(mergeAttribution(stored, touch('direct', now.toISOString()), now)?.last.channel).toBe('facebook')
  })

  it('forgets everything after 30 days', () => {
    const stored = { first: touch('facebook', '2026-10-01T00:00:00Z'), last: touch('facebook', '2026-10-01T00:00:00Z') }
    expect(mergeAttribution(stored, null, now)).toBeNull()
    expect(mergeAttribution(stored, touch('zalo', now.toISOString()), now)?.first.channel).toBe('zalo')
  })
})

describe('parseAttribution', () => {
  it('rejects junk', () => {
    expect(parseAttribution('not json')).toBeNull()
    expect(parseAttribution(JSON.stringify({ first: { channel: 'evil', at: 'x' }, last: {} }))).toBeNull()
    expect(parseAttribution(null)).toBeNull()
  })
  it('accepts a valid record', () => {
    const value = { first: touch('zalo', '2026-12-01T00:00:00Z'), last: touch('tiktok', '2026-12-02T00:00:00Z') }
    expect(parseAttribution(JSON.stringify(value))).toEqual(value)
  })
})

describe('contactChannelForLink', () => {
  it('recognises contact links', () => {
    expect(contactChannelForLink('tel:+84934368132')).toBe('phone')
    expect(contactChannelForLink('https://zalo.me/0934368132')).toBe('zalo')
    expect(contactChannelForLink('https://zaloapp.com/qr/p/abc')).toBe('zalo')
    expect(contactChannelForLink('https://m.me/minhviettravel')).toBe('messenger')
    expect(contactChannelForLink('https://www.google.com/maps/dir/?api=1')).toBe('map')
    expect(contactChannelForLink('https://scan.page/bVpP3F', 'map')).toBe('map')
    expect(contactChannelForLink('https://scan.page/CfStf3')).toBeNull()
    expect(contactChannelForLink('https://www.minhviettravel.com/tours')).toBeNull()
  })
})
