import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildDataLayerEntries, buildGtagParams, contactClickEventName, contentRefFromUrl, looksLikeContact, sanitizeEventParams, trackEvent } from '@/lib/analytics/events'

describe('looksLikeContact', () => {
  it('flags emails and phone numbers in any common Vietnamese format', () => {
    for (const v of ['khach@gmail.com', '0934368132', '0934 368 132', '+84 934.368.132', '(024) 3936-1234']) expect(looksLikeContact(v)).toBe(true)
  })
  it('keeps ordinary values', () => {
    for (const v of ['Tour Nhật Bản 5N4Đ', 'contact-page', 'tour-ghep', '2026', 'Hạ Long 2 ngày 1 đêm']) expect(looksLikeContact(v)).toBe(false)
  })
})

describe('sanitizeEventParams', () => {
  it('drops parameters that are not listed for the event', () => {
    expect(sanitizeEventParams('generate_lead', { form_id: 'contact-page', email: 'a@b.vn', phone: '0912345678', full_name: 'Nguyễn Văn A' })).toEqual({ form_id: 'contact-page' })
  })
  it('drops a listed parameter whose value is an email or phone', () => {
    expect(sanitizeEventParams('search', { search_term: '0912 345 678', search_area: 'visa' })).toEqual({ search_area: 'visa' })
    expect(sanitizeEventParams('search', { search_term: 'toi@gmail.com' })).toEqual({})
  })
  it('trims, cuts to 100 characters and skips empty values', () => {
    const out = sanitizeEventParams('view_item', { item_name: `  ${'a'.repeat(150)}  `, item_id: '   ', item_category: undefined })
    expect(out).toEqual({ item_name: 'a'.repeat(100) })
  })
})

describe('buildDataLayerEntries', () => {
  it('pushes one flat entry for normal events', () => {
    expect(buildDataLayerEntries('share', { method: 'facebook', content_type: 'tour', item_id: 'nhat-ban' })).toEqual([{ event: 'share', method: 'facebook', content_type: 'tour', item_id: 'nhat-ban' }])
  })
  it('clears ecommerce, then sends items for view_item', () => {
    const entries = buildDataLayerEntries('view_item', { content_type: 'tour', item_id: 'x1', item_name: 'Tour X' })
    expect(entries[0]).toEqual({ ecommerce: null })
    expect(entries[1]).toMatchObject({ event: 'view_item', ecommerce: { items: [{ item_id: 'x1', item_name: 'Tour X' }] } })
  })
  it('gtag mode gets items at the top level', () => {
    expect(buildGtagParams('view_item', { item_id: 'x1' })).toEqual({ item_id: 'x1', items: [{ item_id: 'x1' }] })
  })
})

describe('contentRefFromUrl', () => {
  it('maps detail pages to a content type and slug', () => {
    expect(contentRefFromUrl('https://www.minhviettravel.com/tour-ghep-quoc-te/nhat-ban-6n5d')).toEqual({ content_type: 'group_tour_international', item_id: 'nhat-ban-6n5d' })
    expect(contentRefFromUrl('/tin-tuc/bai-a?utm_source=x')).toEqual({ content_type: 'article', item_id: 'bai-a' })
    expect(contentRefFromUrl('/tour/ha-long')).toEqual({ content_type: 'tour', item_id: 'ha-long' })
    expect(contentRefFromUrl('/contact')).toEqual({ content_type: 'page' })
  })
})

describe('contactClickEventName', () => {
  it('maps contact channels', () => {
    expect(contactClickEventName('phone')).toBe('click_phone')
    expect(contactClickEventName('zalo')).toBe('click_zalo')
    expect(contactClickEventName('contact_form')).toBeNull()
  })
})

describe('trackEvent', () => {
  type W = { dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void; __mvGtm?: boolean; location: { pathname: string }; localStorage: { getItem: (k: string) => string | null } }
  let w: W
  let stored: string | null
  beforeEach(() => {
    stored = JSON.stringify({ status: 'granted', at: new Date().toISOString(), v: 1 })
    w = { location: { pathname: '/tour/ha-long' }, localStorage: { getItem: () => stored } }
    vi.stubGlobal('window', w)
  })
  afterEach(() => vi.unstubAllGlobals())

  it('pushes to dataLayer with the page path when GTM is on', () => {
    w.__mvGtm = true
    w.gtag = vi.fn()
    trackEvent('click_zalo', { link_location: 'header' })
    expect(w.dataLayer).toEqual([{ event: 'click_zalo', link_location: 'header', page_path: '/tour/ha-long' }])
    expect(w.gtag).not.toHaveBeenCalled()
  })
  it('sends nothing until the visitor presses "Đồng ý" (consent bar)', () => {
    w.__mvGtm = true
    stored = null
    trackEvent('click_zalo', { link_location: 'header' })
    stored = JSON.stringify({ status: 'denied', at: new Date().toISOString(), v: 1 })
    trackEvent('click_zalo', { link_location: 'header' })
    expect(w.dataLayer).toBeUndefined()
  })
  it('calls gtag when GA4 runs without GTM', () => {
    w.gtag = vi.fn()
    trackEvent('newsletter_signup', { form_id: 'newsletter' })
    expect(w.gtag).toHaveBeenCalledWith('event', 'newsletter_signup', { form_id: 'newsletter', page_path: '/tour/ha-long' })
  })
  it('sends nothing from Admin or auth pages', () => {
    w.location.pathname = '/admin/leads'
    trackEvent('click_phone', {})
    expect(w.dataLayer).toBeUndefined()
  })
})

describe('GTM data model reset', () => {
  it('sets every other known key to undefined so old values do not leak into this event', () => {
    const [entry] = buildDataLayerEntries('share', { method: 'facebook' })
    expect('link_location' in entry).toBe(true)
    expect(entry.link_location).toBeUndefined()
    expect(entry.method).toBe('facebook')
  })
})
