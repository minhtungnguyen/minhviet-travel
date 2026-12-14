import { describe, expect, it } from 'vitest'
import { hasStaffSessionCookie, isBotUserAgent, visitorHash, vnToday } from './visitor'

describe('visitor checks', () => {
  it('spots bots but keeps Zalo / Facebook in-app browsers', () => {
    expect(isBotUserAgent('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)')).toBe(true)
    expect(isBotUserAgent('facebookexternalhit/1.1')).toBe(true)
    expect(isBotUserAgent('Mozilla/5.0 (X11; Linux x86_64) HeadlessChrome/120.0')).toBe(true)
    expect(isBotUserAgent('')).toBe(true)
    expect(isBotUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Zalo iOS/23.10')).toBe(false)
    expect(isBotUserAgent('Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36 [FBAN/FB4A;FBAV/440.0]')).toBe(false)
  })
  it('treats a Supabase auth cookie as staff', () => {
    expect(hasStaffSessionCookie(['_ga', 'sb-gajwusxhdnnzrzfvygts-auth-token.0'])).toBe(true)
    expect(hasStaffSessionCookie(['_ga', 'mv_attr'])).toBe(false)
  })
  it('hash changes per day and never contains the IP', () => {
    const a = visitorHash('203.0.113.5', 'UA', '2026-12-14', 's')
    expect(a).toHaveLength(40)
    expect(a).not.toContain('203')
    expect(visitorHash('203.0.113.5', 'UA', '2026-12-15', 's')).not.toBe(a)
    expect(visitorHash('203.0.113.5', 'UA', '2026-12-14', 's')).toBe(a)
  })
  it('vnToday uses UTC+7', () => {
    expect(vnToday(new Date('2026-12-14T17:30:00Z'))).toBe('2026-12-15')
  })
})
