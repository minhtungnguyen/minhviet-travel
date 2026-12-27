import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const auth = { getClaims: vi.fn(), getUser: vi.fn(), getSession: vi.fn() }
vi.mock('@supabase/ssr', () => ({ createServerClient: () => ({ auth }) }))
vi.mock('@/shared/env', () => ({ getPublicEnv: () => ({ NEXT_PUBLIC_SUPABASE_URL: 'https://x.supabase.co', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'k' }) }))

import { proxy } from '@/proxy'

const token = (aal: string) => `h.${btoa(JSON.stringify({ aal }))}.s`
const openAdmin = async () => (await proxy(new NextRequest('https://site.test/admin/leads'))).headers.get('location')

/** The /admin gate must stay closed whenever the local token check is not certain. */
describe('/admin gate', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.stubEnv('ADMIN_MFA_MODE', 'required')
    auth.getUser.mockResolvedValue({ data: { user: null } })
  })

  it('lets a verified two-factor session through without calling Supabase Auth', async () => {
    auth.getClaims.mockResolvedValue({ data: { claims: { sub: 'u1', aal: 'aal2' } } })
    expect(await openAdmin()).toBeNull()
    expect(auth.getUser).not.toHaveBeenCalled()
  })

  it('sends a forged, expired or missing token to login', async () => {
    auth.getClaims.mockResolvedValue({ data: null, error: new Error('Invalid JWT signature') })
    expect(await openAdmin()).toContain('/login')
    expect(auth.getUser).toHaveBeenCalledOnce()
  })

  it('asks for the code when only the password was given', async () => {
    auth.getClaims.mockResolvedValue({ data: { claims: { sub: 'u1', aal: 'aal1' } } })
    auth.getUser.mockResolvedValue({ data: { user: { id: 'u1', factors: [{ status: 'verified' }] } } })
    auth.getSession.mockResolvedValue({ data: { session: { access_token: token('aal1') } } })
    expect(await openAdmin()).toContain('/xac-thuc-2-lop')
  })

  it('falls back to Supabase Auth when the key cannot be fetched', async () => {
    auth.getClaims.mockRejectedValue(new Error('network'))
    expect(await openAdmin()).toContain('/login')
    expect(auth.getUser).toHaveBeenCalledOnce()
  })
})
