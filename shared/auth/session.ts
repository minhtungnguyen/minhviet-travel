import 'server-only'
import { AppError } from '@/shared/errors/app-error'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { loadActor } from '@/shared/auth/load-actor'
import type { AccountStatus, ActorContext } from '@/shared/auth/guards'

export type { AccountStatus, ActorContext }
export {
  hasPermission,
  requirePermission,
  requireAnyPermission,
  requireActiveMembership,
  requireWebsiteAccess,
} from '@/shared/auth/guards'

/** Auth-only check (no profile/permission resolution) — used by the password-update route. */
export async function requireAuthenticatedUser() {
  const supabase = await getServerSupabaseClient()
  const { data, error } = await supabase.auth.getUser()
  if (error || !data.user) {
    throw AppError.unauthenticated()
  }
  return data.user
}

/**
 * Resolves the full actor context for the current request: Supabase Auth
 * session -> `user_profiles` -> `user_organization_memberships` ->
 * `user_roles` -> `role_permissions` -> `user_website_access`. Throws
 * `UNAUTHENTICATED` if there's no session or no application profile,
 * `ACCOUNT_DISABLED` if the profile is suspended/disabled/terminated.
 * Does NOT throw for missing organization membership — see `ActorContext`
 * in `shared/auth/guards.ts`.
 */
export async function resolveActor(): Promise<ActorContext> {
  const supabase = await getServerSupabaseClient()
  const user = await requireAuthenticatedUser()

  return loadActor(supabase, user.id)
}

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
