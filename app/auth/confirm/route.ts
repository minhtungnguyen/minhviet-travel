import type { NextRequest } from 'next/server'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { safeRedirectPath } from '@/shared/http/safe-redirect'
import { relativeRedirect } from '@/shared/http/relative-redirect'

/**
 * Landing point for the one-time links an admin creates on the "Nhân
 * viên" screen (invite + set-new-password). The link carries Supabase's
 * hashed one-time token; `verifyOtp` exchanges it for a short session
 * and Supabase marks the token used, so the same link cannot be opened
 * twice. The person then chooses their own password on /reset-password.
 */
const ALLOWED_TYPES = new Set(['invite', 'recovery'])

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const tokenHash = searchParams.get('token_hash')
  const type = searchParams.get('type')
  const next = safeRedirectPath(searchParams.get('next'), '/reset-password')

  if (tokenHash && type && ALLOWED_TYPES.has(type)) {
    const supabase = await getServerSupabaseClient()
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: type as 'invite' | 'recovery' })
    if (!error) {
      const target = next.startsWith('/reset-password') ? next : '/reset-password'
      return relativeRedirect(target)
    }
  }

  return relativeRedirect('/login?error=link_expired')
}
