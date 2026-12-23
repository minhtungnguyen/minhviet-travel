import 'server-only'
import type { SupabaseClientLike } from '@/shared/supabase/types'
import type { ActorContext } from '@/shared/auth/guards'
import { AppError } from '@/shared/errors/app-error'
import { getMfaMode, isDepartmentHeadPosition, isTwoFactorMandatory } from '@/shared/auth/mfa'

/**
 * Must this person turn two-factor on before using /admin? By role, or by job
 * title: a head of Marketing or Tour holds the same role as the team, only
 * the position on the staff profile tells them apart. Ask only for people who
 * have not turned it on, so everyone else is spared the extra query.
 */
export async function mustTurnOnTwoFactor(client: SupabaseClientLike, actor: ActorContext): Promise<boolean> {
  const mode = getMfaMode()
  if (mode !== 'required') return false
  if (isTwoFactorMandatory(mode, actor.roles)) return true

  const { data, error } = await client.from('employee_profiles').select('positions(title, level)').eq('user_profile_id', actor.userId).maybeSingle()
  if (error) throw new AppError('INTERNAL_ERROR', 'Failed to resolve staff position')
  return isDepartmentHeadPosition(data?.positions)
}
