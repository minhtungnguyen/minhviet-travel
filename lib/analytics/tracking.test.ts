import { describe, expect, it } from 'vitest'
import { TRACKING_NONE, gtmBootstrap, isTrackedPath, resolveTracking } from '@/lib/analytics/tracking'

describe('resolveTracking', () => {
  it('loads only GTM when a container id is set, keeping the GA4 id for the opt-out flag', () => {
    expect(
      resolveTracking({ 'analytics.gtm_container_id': 'GTM-M7492RF5', 'analytics.ga4_measurement_id': 'G-ZYVMGSWS45' }),
    ).toEqual({ mode: 'gtm', gtmId: 'GTM-M7492RF5', ga4Id: 'G-ZYVMGSWS45' })
  })

  it('falls back to direct GA4 only when there is no container', () => {
    expect(resolveTracking({ 'analytics.gtm_container_id': '', 'analytics.ga4_measurement_id': 'G-ZYVMGSWS45' })).toEqual({
      mode: 'ga4',
      gtmId: null,
      ga4Id: 'G-ZYVMGSWS45',
    })
  })

  it('trims and upper-cases what was typed in Admin', () => {
    expect(resolveTracking({ 'analytics.gtm_container_id': '  gtm-m7492rf5 ' })).toMatchObject({ mode: 'gtm', gtmId: 'GTM-M7492RF5' })
  })

  it('ignores missing, empty and malformed ids (they are put into an inline script)', () => {
    expect(resolveTracking(null)).toEqual(TRACKING_NONE)
    expect(resolveTracking({})).toEqual(TRACKING_NONE)
    expect(resolveTracking({ 'analytics.gtm_container_id': "GTM-1');alert(1)//" })).toEqual(TRACKING_NONE)
    expect(resolveTracking({ 'analytics.gtm_container_id': 'UA-12345-1' })).toEqual(TRACKING_NONE)
    expect(resolveTracking({ 'analytics.gtm_container_id': 42 })).toEqual(TRACKING_NONE)
  })
})

describe('isTrackedPath', () => {
  it('tracks public pages', () => {
    for (const p of ['/', '/tin-tuc/abc', '/tour-ghep-trong-nuoc', '/contact', '/administrator-tips']) expect(isTrackedPath(p)).toBe(true)
  })
  it('never tracks admin, auth callbacks or password reset links', () => {
    for (const p of ['/admin', '/admin/leads/1', '/auth/callback', '/reset-password']) expect(isTrackedPath(p)).toBe(false)
  })
})

describe('gtmBootstrap', () => {
  it('is the standard snippet for the given container', () => {
    const s = gtmBootstrap('GTM-M7492RF5')
    expect(s).toContain("'dataLayer','GTM-M7492RF5'")
    expect(s).toContain('https://www.googletagmanager.com/gtm.js?id=')
  })
})
