import { describe, expect, it } from 'vitest'
import { relativeRedirect } from '@/shared/http/relative-redirect'

describe('relativeRedirect', () => {
  it('sends a relative Location so the browser keeps the public domain', () => {
    const res = relativeRedirect('/reset-password?lan-dau=1')
    expect(res.status).toBe(307)
    expect(res.headers.get('location')).toBe('/reset-password?lan-dau=1')
    expect(res.headers.get('location')).not.toMatch(/localhost|^https?:/)
  })

  it('never points off-site', () => {
    for (const bad of ['https://evil.example', '//evil.example', '/\\evil.example', 'reset-password']) {
      expect(relativeRedirect(bad).headers.get('location')).toBe('/')
    }
  })
})
