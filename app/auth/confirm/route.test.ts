import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const verifyOtp = vi.fn()
vi.mock('@/shared/supabase/server-client', () => ({
  getServerSupabaseClient: async () => ({ auth: { verifyOtp } }),
}))

import { GET } from '@/app/auth/confirm/route'

const call = (qs: string) => GET(new NextRequest(`https://minhviettravel.com/auth/confirm?${qs}`))
// Location is relative on purpose; resolve it the way a browser would.
const location = (res: Response) => new URL(res.headers.get('location')!, 'https://minhviettravel.com')

describe('/auth/confirm (one-time staff links)', () => {
  beforeEach(() => verifyOtp.mockReset())

  it('exchanges a valid invite token and sends the person to set a password', async () => {
    verifyOtp.mockResolvedValue({ error: null })
    const res = await call('token_hash=abc&type=invite&next=%2Freset-password%3Flan-dau%3D1')
    expect(verifyOtp).toHaveBeenCalledWith({ token_hash: 'abc', type: 'invite' })
    expect(location(res).pathname).toBe('/reset-password')
    expect(location(res).searchParams.get('lan-dau')).toBe('1')
  })

  it('never redirects anywhere but the set-password page, even after a valid token', async () => {
    verifyOtp.mockResolvedValue({ error: null })
    for (const next of ['https://evil.example', '//evil.example', '/admin/users']) {
      const res = await call(`token_hash=abc&type=recovery&next=${encodeURIComponent(next)}`)
      expect(location(res).origin).toBe('https://minhviettravel.com')
      expect(location(res).pathname).toBe('/reset-password')
    }
  })

  it('refuses other OTP types without calling Supabase', async () => {
    for (const type of ['signup', 'magiclink', 'email_change', '']) {
      const res = await call(`token_hash=abc&type=${type}`)
      expect(location(res).searchParams.get('error')).toBe('link_expired')
    }
    expect(verifyOtp).not.toHaveBeenCalled()
  })

  it('treats a used or expired token as an expired link', async () => {
    verifyOtp.mockResolvedValue({ error: { message: 'Token has expired or is invalid' } })
    const res = await call('token_hash=used&type=invite')
    expect(location(res).pathname).toBe('/login')
    expect(location(res).searchParams.get('error')).toBe('link_expired')
  })

  it('never sends the person to localhost when the server sits behind nginx', async () => {
    verifyOtp.mockResolvedValue({ error: null })
    // `next start` on the VPS sees itself as localhost:3000; the redirect must not leak that.
    const res = await GET(new NextRequest('https://localhost:3000/auth/confirm?token_hash=abc&type=invite&next=%2Freset-password%3Flan-dau%3D1'))
    const raw = res.headers.get('location')!
    expect(raw).toBe('/reset-password?lan-dau=1')
    expect(raw).not.toContain('localhost')
  })
})
