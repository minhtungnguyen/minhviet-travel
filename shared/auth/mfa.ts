/**
 * Two-factor sign-in (TOTP, e.g. Google Authenticator) rules. Pure logic,
 * no Supabase or `server-only` import, so proxy.ts and unit tests can use it.
 *
 * Supabase Auth marks a session `aal1` after the password and `aal2` after
 * a 6-digit code. A person who turned two-factor on must reach `aal2`
 * before anything in /admin or /api/v1 answers.
 */

export const TWO_FACTOR_PATH = '/xac-thuc-2-lop'
export const TWO_FACTOR_SETUP_PATH = '/xac-thuc-2-lop/thiet-lap'
export const SECURITY_PATH = '/admin/bao-mat'

/**
 * Roles that must have two-factor (unless `ADMIN_MFA_MODE` relaxes it):
 * administrators, company leaders and the roles only a department head holds.
 * Heads whose role is shared with their team are found by position, see
 * `two-factor-policy.ts`.
 */
export const MFA_REQUIRED_ROLES = ['SUPER_ADMIN', 'ADMIN', 'CEO', 'MANAGER', 'SALES_MANAGER', 'OPS_MANAGER', 'CHIEF_ACCOUNTANT']

/**
 * - `required` (default): administrators, company leaders and department heads
 *   must turn two-factor on before using /admin; anyone else who turned it on is asked for a code.
 * - `optional`: only people who turned two-factor on are asked for a code.
 * - `off`: the web server asks nobody. Set on the server only. The database
 *   still gives no data to a password-only session of someone who turned
 *   two-factor on (policies/0041).
 */
export type MfaMode = 'optional' | 'required' | 'off'

export function getMfaMode(value: string | undefined = process.env.ADMIN_MFA_MODE): MfaMode {
  const mode = value?.trim().toLowerCase()
  return mode === 'optional' || mode === 'off' ? mode : 'required'
}

export type AuthLevel = 'aal1' | 'aal2'

/**
 * Reads `aal` from an access token. Only call it with a token that
 * `auth.getUser()` has just accepted: this does not check the signature.
 * Anything unreadable counts as the lower level.
 */
export function readAuthLevel(accessToken: string | null | undefined): AuthLevel {
  try {
    const payload = (accessToken ?? '').split('.')[1]
    if (!payload) return 'aal1'
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'))
    return (JSON.parse(json) as { aal?: unknown }).aal === 'aal2' ? 'aal2' : 'aal1'
  } catch {
    return 'aal1'
  }
}

type FactorLike = { status: string }

export function hasVerifiedFactor(user: { factors?: FactorLike[] | null } | null | undefined): boolean {
  return (user?.factors ?? []).some((factor) => factor.status === 'verified')
}

/** The person turned two-factor on but has not typed a code in this session. */
export function needsTwoFactorCode(input: { mode: MfaMode; level: AuthLevel; enrolled: boolean }): boolean {
  return input.mode !== 'off' && input.enrolled && input.level !== 'aal2'
}

export function isTwoFactorMandatory(mode: MfaMode, roles: string[]): boolean {
  return mode === 'required' && roles.some((role) => MFA_REQUIRED_ROLES.includes(role))
}

/** Level 1 is the top position of a department ("Trưởng phòng"); titles added by hand may have no level. */
export function isDepartmentHeadPosition(position: { title: string; level: number | null } | null | undefined): boolean {
  if (!position) return false
  return position.level === 1 || position.title.normalize('NFC').trim().toLowerCase().startsWith('trưởng phòng')
}

/**
 * After a recovery code removed two-factor: finish a password reset that was
 * under way, otherwise go to the screen that asks to turn it on again.
 */
export function afterRecoveryPath(next: string): string {
  return next.startsWith('/reset-password') ? next : `${SECURITY_PATH}?khoi-phuc=1`
}

/** Digits only, so "123 456" (how Google Authenticator shows it) works. */
export function normalizeTotpCode(raw: string): string | null {
  const code = raw.replace(/\s+/g, '')
  return /^\d{6}$/.test(code) ? code : null
}
