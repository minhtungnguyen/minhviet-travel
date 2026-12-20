import { describe, expect, it } from 'vitest'
import { CONSENT_MAX_AGE_MS, consentModeSnippet, gaCookieNames, parseConsent, serializeConsent } from '@/lib/consent/consent'
import { consentContentSchema, consentContentSeed } from '@/lib/consent/consent-content'

const now = new Date('2026-12-20T10:00:00Z')

describe('đồng ý cookie', () => {
  it('round-trips a choice and rejects junk', () => {
    expect(parseConsent(serializeConsent('granted', now), now)).toMatchObject({ status: 'granted' })
    expect(parseConsent(serializeConsent('denied', now), now)).toMatchObject({ status: 'denied' })
    expect(parseConsent(null, now)).toBeNull()
    expect(parseConsent('not json', now)).toBeNull()
    expect(parseConsent(JSON.stringify({ status: 'maybe', at: now.toISOString(), v: 1 }), now)).toBeNull()
    expect(parseConsent(JSON.stringify({ status: 'granted', at: now.toISOString() }), now)).toBeNull()
  })

  it('asks again after 12 months', () => {
    const old = new Date(now.getTime() - CONSENT_MAX_AGE_MS - 1000)
    expect(parseConsent(serializeConsent('granted', old), now)).toBeNull()
  })

  it('consent mode keeps ads denied', () => {
    const s = consentModeSnippet()
    expect(s).toContain("gtag('consent','default'")
    expect(s).toContain("ad_storage:'denied'")
    expect(s).toContain("ad_user_data:'denied'")
    expect(s).toContain("analytics_storage:'granted'")
  })

  it('finds only Google Analytics cookies to clear', () => {
    expect(gaCookieNames('_ga=1; _ga_ZYVMGSWS45=2; mv_x=3; _gid=4; _gat_UA-1=5; sb-auth=6')).toEqual(['_ga', '_ga_ZYVMGSWS45', '_gid', '_gat_UA-1'])
  })

  it('seed is valid and links to the privacy page', () => {
    expect(consentContentSchema.parse(consentContentSeed).bar.policyHref).toBe('/chinh-sach-bao-mat')
    expect(() => consentContentSchema.parse({ ...consentContentSeed, bar: { ...consentContentSeed.bar, policyHref: 'javascript:alert(1)' } })).toThrow()
  })
})
