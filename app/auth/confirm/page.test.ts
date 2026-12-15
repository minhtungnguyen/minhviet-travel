import { describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'

const verifyOtp = vi.fn()
vi.mock('@/shared/supabase/server-client', () => ({
  getServerSupabaseClient: async () => ({ auth: { verifyOtp } }),
}))

describe('/auth/confirm page (link preview safety)', () => {
  it('opening the link (GET) never uses the token: only the button does', () => {
    const page = readFileSync('app/auth/confirm/page.tsx', 'utf8')
    expect(page).not.toMatch(/verifyOtp|getServerSupabaseClient/)
    expect(page).toMatch(/<form action=\{confirmStaffLink\}/)
  })
})
