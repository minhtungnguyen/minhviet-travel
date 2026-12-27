import 'server-only'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'
import { removeTwoFactor } from '@/modules/access-control/infrastructure/two-factor-admin'

/**
 * Service-role exception #5 (see shared/supabase/admin-client.ts):
 * Supabase Auth's admin API is the only way to create a login for a new
 * staff member, issue a one-time set-password link without SMTP, and
 * stop a locked account from refreshing its session. Every caller is
 * `StaffAccountService`, which checks `user.manage` and the "not
 * stronger than you" rule first. Never returns or logs a password; the
 * only secret it returns is Supabase's hashed one-time token, which the
 * admin passes on as a link.
 */
export interface StaffAuthAdmin {
  /** Creates the auth identity and returns its id + one-time invite token hash. */
  createInvite(email: string, displayName: string): Promise<{ userId: string; tokenHash: string }>
  /** One-time "set a new password" token for an existing identity. */
  createRecovery(email: string): Promise<{ tokenHash: string }>
  /** true = block sign-in and session refresh (locked); false = allow again. */
  setBlocked(userId: string, blocked: boolean): Promise<void>
  /** Rollback for a half-finished invite. */
  deleteIdentity(userId: string): Promise<void>
  findEmail(userId: string): Promise<string | null>
  /** Lost phone: remove the authenticator and the recovery code. */
  removeTwoFactor(userId: string): Promise<void>
}

export class EmailAlreadyRegisteredError extends Error {
  constructor() {
    super('Email này đã có tài khoản. Hãy tìm người đó trong danh sách nhân viên.')
  }
}

const BLOCK_DURATION = '876000h' // ~100 years: "until unlocked"

export class SupabaseStaffAuthAdmin implements StaffAuthAdmin {
  private get client() {
    return getAdminSupabaseClient()
  }

  async createInvite(email: string, displayName: string) {
    const { data, error } = await this.client.auth.admin.generateLink({
      type: 'invite',
      email,
      options: { data: { display_name: displayName } },
    })
    if (error) {
      if (/already|registered|exists/i.test(error.message)) throw new EmailAlreadyRegisteredError()
      throw new Error(`Không tạo được lời mời: ${error.message}`)
    }
    return { userId: data.user.id, tokenHash: data.properties.hashed_token }
  }

  async createRecovery(email: string) {
    const { data, error } = await this.client.auth.admin.generateLink({ type: 'recovery', email })
    if (error) throw new Error(`Không tạo được link đặt mật khẩu: ${error.message}`)
    return { tokenHash: data.properties.hashed_token }
  }

  async setBlocked(userId: string, blocked: boolean) {
    const { error } = await this.client.auth.admin.updateUserById(userId, {
      ban_duration: blocked ? BLOCK_DURATION : 'none',
    })
    if (error) throw new Error(`Không cập nhật được trạng thái đăng nhập: ${error.message}`)
  }

  async deleteIdentity(userId: string) {
    await this.client.auth.admin.deleteUser(userId)
  }

  async findEmail(userId: string) {
    const { data } = await this.client.auth.admin.getUserById(userId)
    return data.user?.email ?? null
  }

  async removeTwoFactor(userId: string) {
    await removeTwoFactor(userId)
  }
}

/**
 * First successful password sign-in of an invited person: INVITED →
 * ACTIVE. Runs with the service role because the guard trigger forbids
 * anyone from changing their *own* status (correctly). The conditional
 * `eq('account_status', 'INVITED')` makes it a no-op for every other
 * state, so it can never unlock a locked account.
 */
export async function activateInvitedProfile(userId: string): Promise<boolean> {
  const { data, error } = await getAdminSupabaseClient()
    .from('user_profiles')
    .update({ account_status: 'ACTIVE' })
    .eq('id', userId)
    .eq('account_status', 'INVITED')
    .select('id')
  if (error) return false
  return (data ?? []).length > 0
}
