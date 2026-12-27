import { describe, expect, it } from 'vitest'
import config from '@/next.config.mjs'

describe('security headers', () => {
  it('go out with every address and hide the framework name', async () => {
    const next = config('phase-development-server')
    const rules = await next.headers!()
    expect(rules.map((rule) => rule.source)).toEqual(['/:path*'])
    const sent = Object.fromEntries(rules[0].headers.map((h) => [h.key, h.value]))
    expect(sent['X-Frame-Options']).toBe('SAMEORIGIN')
    expect(sent['Content-Security-Policy']).toContain("frame-ancestors 'self'")
    expect(sent['X-Content-Type-Options']).toBe('nosniff')
    expect(sent['Strict-Transport-Security']).toBe('max-age=2592000')
    expect(next.poweredByHeader).toBe(false)
  })
})
