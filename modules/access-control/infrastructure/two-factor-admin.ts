import 'server-only'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'
import { hasVerifiedFactor } from '@/shared/auth/mfa'
import { RECOVERY_METADATA_KEY, readRecoveryRecord } from '@/shared/auth/mfa-recovery-code'

/**
 * Service-role exception #10 (see shared/supabase/admin-client.ts): keep the
 * hash of a person's recovery code where they cannot edit it, and remove
 * two-factor for someone who lost their phone. Callers prove the right
 * first: a valid TOTP code, a valid recovery code, or SUPER_ADMIN.
 */
export async function saveRecoveryHash(userId: string, hash: string): Promise<void> {
  const { error } = await getAdminSupabaseClient().auth.admin.updateUserById(userId, {
    app_metadata: { [RECOVERY_METADATA_KEY]: { hash, created_at: new Date().toISOString() } },
  })
  if (error) throw new Error(`Không lưu được mã khôi phục: ${error.message}`)
}

/** `null` removes the key (Supabase Auth merges app_metadata key by key). */
export async function clearRecoveryHash(userId: string): Promise<void> {
  const { error } = await getAdminSupabaseClient().auth.admin.updateUserById(userId, {
    app_metadata: { [RECOVERY_METADATA_KEY]: null },
  })
  if (error) throw new Error(`Không xóa được mã khôi phục: ${error.message}`)
}

/** Fresh from Supabase Auth, never from the browser's cookie. */
export async function readRecovery(userId: string) {
  const { data, error } = await getAdminSupabaseClient().auth.admin.getUserById(userId)
  if (error) throw new Error(`Không đọc được mã khôi phục: ${error.message}`)
  return readRecoveryRecord(data.user?.app_metadata)
}

export async function isTwoFactorOn(userId: string): Promise<boolean> {
  const { data } = await getAdminSupabaseClient().auth.admin.getUserById(userId)
  return hasVerifiedFactor(data.user)
}

/**
 * Factors first, recovery code last: if Supabase fails half-way, the person
 * can still use the same code again instead of being locked out. The next
 * set-up always overwrites the stored hash.
 */
export async function removeTwoFactor(userId: string): Promise<void> {
  const { auth } = getAdminSupabaseClient()
  const { data, error } = await auth.admin.mfa.listFactors({ userId })
  if (error) throw new Error(`Không đọc được xác thực 2 lớp: ${error.message}`)
  for (const factor of data.factors) {
    const { error: deleteError } = await auth.admin.mfa.deleteFactor({ userId, id: factor.id })
    if (deleteError) throw new Error(`Không gỡ được xác thực 2 lớp: ${deleteError.message}`)
  }
  await clearRecoveryHash(userId)
}
