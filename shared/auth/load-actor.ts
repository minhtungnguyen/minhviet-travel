import 'server-only'
import type { SupabaseClientLike } from '@/shared/supabase/types'
import { AppError } from '@/shared/errors/app-error'
import { DISABLED_ACCOUNT_STATUSES, type AccountStatus, type ActorContext } from '@/shared/auth/guards'

/**
 * Builds the actor context of one user id: `user_profiles` ->
 * `user_organization_memberships` -> `user_roles` -> `role_permissions` ->
 * `user_website_access`. The caller must already have proved who the person
 * is: `resolveActor()` by the signed-in session, the Telegram webhook by a
 * signed link between the Telegram account and the staff account.
 */
export async function loadActor(client: SupabaseClientLike, userId: string): Promise<ActorContext> {
  const { data: profile, error: profileError } = await client.from('user_profiles').select('account_status').eq('id', userId).maybeSingle()
  if (profileError) throw new AppError('INTERNAL_ERROR', 'Failed to resolve application profile')
  if (!profile) throw AppError.unauthenticated('No application profile exists for this account')
  if (DISABLED_ACCOUNT_STATUSES.includes(profile.account_status as AccountStatus)) throw AppError.accountDisabled()

  const { data: membership } = await client
    .from('user_organization_memberships')
    .select('organization_id')
    .eq('user_profile_id', userId)
    .eq('status', 'ACTIVE')
    .limit(1)
    .maybeSingle()

  const { data: roleRows } = await client.from('user_roles').select('role_id, roles(key)').eq('user_profile_id', userId)
  const roleIds = (roleRows ?? []).map((r) => r.role_id)
  const roleKeys = (roleRows ?? []).map((r) => r.roles?.key).filter((key): key is string => Boolean(key))

  let permissionKeys: string[] = []
  if (roleIds.length > 0) {
    const { data: permRows } = await client.from('role_permissions').select('permissions(key)').in('role_id', roleIds)
    permissionKeys = (permRows ?? []).map((r) => r.permissions?.key).filter((key): key is string => Boolean(key))
  }

  const { data: accessRows } = await client.from('user_website_access').select('website_id').eq('user_profile_id', userId).eq('status', 'ACTIVE')

  return {
    userId,
    organizationId: membership?.organization_id ?? null,
    roles: roleKeys,
    permissions: new Set(permissionKeys),
    websiteIds: (accessRows ?? []).map((r) => r.website_id),
    accountStatus: profile.account_status as AccountStatus,
  }
}
