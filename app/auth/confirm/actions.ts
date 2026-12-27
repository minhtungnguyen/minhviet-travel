'use server'

import { redirect } from 'next/navigation'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { safeRedirectPath } from '@/shared/http/safe-redirect'
import { TWO_FACTOR_PATH, getMfaMode, hasVerifiedFactor } from '@/shared/auth/mfa'

const ALLOWED_TYPES = new Set(['invite', 'recovery'])

/**
 * Uses the one-time token only when the person presses the button on
 * /auth/confirm. Zalo, Gmail, Messenger… open every link they see to
 * build a preview; when the old GET route used the token, that preview
 * robot spent it and the real person landed on "link đã hết hạn".
 * A robot never submits a form, so the token now survives previews.
 * `redirect()` sends a relative Location, so it never leaks localhost.
 */
export async function confirmStaffLink(formData: FormData): Promise<void> {
  const tokenHash = String(formData.get('token_hash') ?? '')
  const type = String(formData.get('type') ?? '')
  const next = safeRedirectPath(String(formData.get('next') ?? ''), '/reset-password')

  if (!tokenHash || !ALLOWED_TYPES.has(type)) redirect('/login?error=link_expired')

  const supabase = await getServerSupabaseClient()
  const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: type as 'invite' | 'recovery' })
  if (error) redirect('/login?error=link_expired')

  const target = next.startsWith('/reset-password') ? next : '/reset-password'
  // Supabase refuses a new password until the 6-digit code is given.
  if (getMfaMode() !== 'off' && hasVerifiedFactor(data?.user)) redirect(`${TWO_FACTOR_PATH}?next=${encodeURIComponent(target)}`)
  redirect(target)
}
