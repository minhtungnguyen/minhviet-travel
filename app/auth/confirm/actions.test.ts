import { beforeEach, describe, expect, it, vi } from 'vitest'

const verifyOtp = vi.fn()
vi.mock('@/shared/supabase/server-client', () => ({
  getServerSupabaseClient: async () => ({ auth: { verifyOtp } }),
}))
class Redirect extends Error {
  constructor(public readonly to: string) {
    super(to)
  }
}
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw new Redirect(to)
  },
}))

import { confirmStaffLink } from '@/app/auth/confirm/actions'

const form = (fields: Record<string, string>) => {
  const fd = new FormData()
  for (const [k, v] of Object.entries(fields)) fd.set(k, v)
  return fd
}
const target = async (fields: Record<string, string>) => {
  try {
    await confirmStaffLink(form(fields))
  } catch (e) {
    if (e instanceof Redirect) return e.to
    throw e
  }
  throw new Error('no redirect')
}

describe('confirmStaffLink (button on /auth/confirm)', () => {
  beforeEach(() => verifyOtp.mockReset())

  it('uses an invite token and sends the person to set a first password', async () => {
    verifyOtp.mockResolvedValue({ error: null })
    const to = await target({ token_hash: 'abc', type: 'invite', next: '/reset-password?lan-dau=1' })
    expect(verifyOtp).toHaveBeenCalledWith({ token_hash: 'abc', type: 'invite' })
    expect(to).toBe('/reset-password?lan-dau=1')
  })

  it('redirects are relative (never localhost) and never off the set-password page', async () => {
    verifyOtp.mockResolvedValue({ error: null })
    for (const next of ['https://evil.example', '//evil.example', '/admin/users']) {
      const to = await target({ token_hash: 'abc', type: 'recovery', next })
      expect(to).toBe('/reset-password')
    }
  })

  it('refuses other OTP types without touching Supabase', async () => {
    for (const type of ['signup', 'magiclink', 'email_change', '']) {
      expect(await target({ token_hash: 'abc', type })).toBe('/login?error=link_expired')
    }
    expect(verifyOtp).not.toHaveBeenCalled()
  })

  it('asks for the 6-digit code first when the person has two-factor on', async () => {
    verifyOtp.mockResolvedValue({ data: { user: { factors: [{ status: 'verified' }] } }, error: null })
    expect(await target({ token_hash: 'abc', type: 'recovery' })).toBe('/xac-thuc-2-lop?next=%2Freset-password')
  })

  it('treats a used or expired token as an expired link', async () => {
    verifyOtp.mockResolvedValue({ error: { message: 'Token has expired or is invalid' } })
    expect(await target({ token_hash: 'used', type: 'invite' })).toBe('/login?error=link_expired')
  })
})
