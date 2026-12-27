import 'server-only'
import { cache } from 'react'
import { AppError } from '@/shared/errors/app-error'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { loadActor } from '@/shared/auth/load-actor'
import { mustTurnOnTwoFactor } from '@/shared/auth/two-factor-policy'
import { getMfaMode, hasVerifiedFactor, needsTwoFactorCode, readAuthLevel } from '@/shared/auth/mfa'
import type { AccountStatus, ActorContext } from '@/shared/auth/guards'

export type { AccountStatus, ActorContext }
export {
  hasPermission,
  requirePermission,
  requireAnyPermission,
  requireActiveMembership,
  requireWebsiteAccess,
} from '@/shared/auth/guards'

/**
 * Who is signed in and how far (password only, or password + code). Does
 * NOT refuse a session that still owes a code: only the two-factor pages
 * and their actions may use it directly.
 */
export async function readSignIn() {
  const supabase = await getServerSupabaseClient()
  const { data, error } = await supabase.auth.getUser()
  if (error || !data.user) {
    throw AppError.unauthenticated()
  }
  // Same token `getUser()` just had Supabase Auth verify; `factors` comes
  // from that verified answer, never from the editable cookie.
  const { data: current } = await supabase.auth.getSession()
  const level = readAuthLevel(current.session?.access_token)
  const enrolled = hasVerifiedFactor(data.user)
  return { user: data.user, level, enrolled, needsCode: needsTwoFactorCode({ mode: getMfaMode(), level, enrolled }) }
}

/** Auth-only check (no profile/permission resolution) — used by the password-update route. */
export async function requireAuthenticatedUser() {
  const { user, needsCode } = await readSignIn()
  if (needsCode) throw AppError.mfaRequired('code')
  return user
}

/**
 * Resolves the full actor context for the current request: Supabase Auth
 * session -> `user_profiles` -> `user_organization_memberships` ->
 * `user_roles` -> `role_permissions` -> `user_website_access`. Throws
 * `UNAUTHENTICATED` if there's no session or no application profile,
 * `ACCOUNT_DISABLED` if the profile is suspended/disabled/terminated,
 * `MFA_REQUIRED` if two-factor is still owed (docs/security/xac-thuc-2-lop.md).
 * Does NOT throw for missing organization membership — see `ActorContext`
 * in `shared/auth/guards.ts`.
 *
 * `cache`: the admin layout and the page both ask during one render; the
 * second gets the same answer instead of repeating the 6 reads. It lasts for
 * that render only, never across requests.
 */
export const resolveActor = cache(async (): Promise<ActorContext> => {
  const supabase = await getServerSupabaseClient()
  const user = await requireAuthenticatedUser()

  const actor = await loadActor(supabase, user.id)
  if (!hasVerifiedFactor(user) && (await mustTurnOnTwoFactor(supabase, actor))) throw AppError.mfaRequired('setup')
  return actor
})

/** `resolveActor()` plus the profile fields `/api/v1/auth/me` returns. */
export async function getCurrentApplicationUser() {
  const actor = await resolveActor()
  const supabase = await getServerSupabaseClient()
  const { data: profile, error } = await supabase
    .from('user_profiles')
    .select('id, display_name, avatar_media_id, locale, timezone, account_status, last_login_at, created_at')
    .eq('id', actor.userId)
    .maybeSingle()

  if (error || !profile) {
    throw new AppError('INTERNAL_ERROR', 'Failed to load application profile')
  }
  return { actor, profile }
}
