'use server'

import QRCode from 'qrcode'
import { revalidatePath } from 'next/cache'
import type { User } from '@supabase/supabase-js'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { readSignIn } from '@/shared/auth/session'
import { loadActor } from '@/shared/auth/load-actor'
import { AppError } from '@/shared/errors/app-error'
import { SECURITY_PATH, afterRecoveryPath, normalizeTotpCode } from '@/shared/auth/mfa'
import { generateRecoveryCode, hashRecoveryCode, matchesRecoveryCode } from '@/shared/auth/mfa-recovery-code'
import { clearRecoveryHash, readRecovery, removeTwoFactor, saveRecoveryHash } from '@/modules/access-control/infrastructure/two-factor-admin'
import { recordAuditLog, recordSecurityEvent } from '@/modules/audit/application/audit.service'
import { newRequestId } from '@/shared/http/request-id'
import { safeRedirectPath } from '@/shared/http/safe-redirect'
import { logger } from '@/shared/logging/logger'

type Failure = { ok: false; message: string }

const WRONG_CODE = 'Mã chưa đúng hoặc đã hết hạn. Chờ ứng dụng hiện mã mới rồi nhập lại; nếu vẫn sai, bật "Đặt giờ tự động" trên điện thoại.'
const CODE_FORMAT = 'Mã gồm đúng 6 chữ số.'
const TOO_MANY = 'Bạn thử quá nhiều lần. Chờ vài phút rồi nhập lại.'

/** Signed in with a password and still an active staff account. */
async function currentStaff() {
  const signIn = await readSignIn()
  await loadActor(await getServerSupabaseClient(), signIn.user.id)
  return signIn
}

function failure(error: unknown): Failure {
  if (error instanceof AppError && error.code === 'UNAUTHENTICATED') {
    return { ok: false, message: 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.' }
  }
  if (error instanceof AppError && error.code !== 'INTERNAL_ERROR') return { ok: false, message: error.message }
  logger.error('two-factor', 'Two-factor action failed', { error: error instanceof Error ? error.message : String(error) })
  return { ok: false, message: 'Có lỗi xảy ra. Vui lòng thử lại.' }
}

async function audit(userId: string, action: string) {
  await recordAuditLog({ actorUserId: userId, action, entityType: 'auth', entityId: userId, requestId: newRequestId(), source: 'admin-ui' })
}

/** Checks a code against the person's authenticator; success lifts the session to `aal2`. */
async function verifyCode(user: User, rawCode: string): Promise<{ ok: true } | Failure> {
  const code = normalizeTotpCode(rawCode)
  if (!code) return { ok: false, message: CODE_FORMAT }
  const supabase = await getServerSupabaseClient()
  const factors = (user.factors ?? []).filter((f) => f.factor_type === 'totp' && f.status === 'verified')
  for (const factor of factors) {
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code })
    if (!error) return { ok: true }
    if (error.status === 429) return { ok: false, message: TOO_MANY }
  }
  await recordSecurityEvent({ actorUserId: user.id, eventType: 'LOGIN_FAILURE', metadata: { reason: 'mfa_wrong_code' } })
  return { ok: false, message: WRONG_CODE }
}

export async function verifyLoginCodeAction(code: string, next: string | null): Promise<{ ok: true; redirectTo: string } | Failure> {
  try {
    const { user } = await currentStaff()
    const result = await verifyCode(user, code)
    if (!result.ok) return result
    await audit(user.id, 'auth.mfa.verified')
    return { ok: true, redirectTo: safeRedirectPath(next, '/admin') }
  } catch (error) {
    return failure(error)
  }
}

/** Lost phone: password + recovery code removes two-factor, then the person sets it up again. */
export async function submitRecoveryCodeAction(code: string, next: string | null): Promise<{ ok: true; redirectTo: string } | Failure> {
  try {
    const { user } = await currentStaff()
    const record = await readRecovery(user.id)
    if (!matchesRecoveryCode(code, record?.hash)) {
      await recordSecurityEvent({ actorUserId: user.id, eventType: 'LOGIN_FAILURE', metadata: { reason: 'mfa_wrong_recovery_code' } })
      return { ok: false, message: 'Mã khôi phục chưa đúng hoặc đã được dùng.' }
    }
    await removeTwoFactor(user.id)
    await audit(user.id, 'auth.mfa.recovery_code_used')
    await recordSecurityEvent({ actorUserId: user.id, eventType: 'SUSPICIOUS_ACTIVITY', metadata: { reason: 'mfa_recovery_code_used' } })
    return { ok: true, redirectTo: afterRecoveryPath(safeRedirectPath(next, '/admin')) }
  } catch (error) {
    return failure(error)
  }
}

/**
 * New QR code. Someone who already has two-factor must have passed a code
 * in this session (changing phones); the old phone keeps working until the
 * new one is confirmed.
 */
export async function startSetupAction(): Promise<{ ok: true; factorId: string; qr: string; secret: string } | Failure> {
  try {
    const { user, enrolled, level } = await currentStaff()
    if (enrolled && level !== 'aal2') throw AppError.mfaRequired('code')
    const supabase = await getServerSupabaseClient()
    // Leftovers of a set-up that was never finished.
    for (const factor of user.factors ?? []) {
      if (factor.status !== 'verified') await supabase.auth.mfa.unenroll({ factorId: factor.id })
    }
    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: 'totp',
      issuer: 'Minh Viet Travel',
      friendlyName: `Google Authenticator ${new Date().toISOString()}`,
    })
    if (error) {
      if (error.code === 'mfa_totp_enroll_not_enabled') {
        return { ok: false, message: 'Supabase đang tắt xác thực 2 lớp. Vào Supabase → Authentication → Multi-Factor, bật "TOTP (App Authenticator)".' }
      }
      throw error
    }
    const qr = await QRCode.toDataURL(data.totp.uri, { width: 480, margin: 2, errorCorrectionLevel: 'M' })
    return { ok: true, factorId: data.id, qr, secret: data.totp.secret }
  } catch (error) {
    return failure(error)
  }
}

async function issueRecoveryCode(userId: string): Promise<string | null> {
  const code = generateRecoveryCode()
  try {
    await saveRecoveryHash(userId, hashRecoveryCode(code))
    return code
  } catch (error) {
    logger.error('two-factor', 'Could not store recovery code', { error: error instanceof Error ? error.message : String(error) })
    return null
  }
}

/** Two-factor becomes active only after the phone shows a correct code. */
export async function confirmSetupAction(factorId: string, rawCode: string): Promise<{ ok: true; recoveryCode: string | null } | Failure> {
  try {
    const { user } = await currentStaff()
    const code = normalizeTotpCode(rawCode)
    if (!code) return { ok: false, message: CODE_FORMAT }
    const supabase = await getServerSupabaseClient()
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code })
    if (error) {
      if (error.status === 429) return { ok: false, message: TOO_MANY }
      if (error.code === 'mfa_factor_not_found') return { ok: false, message: 'Mã QR này đã quá hạn (5 phút). Bấm "Tạo mã QR khác" rồi quét lại.' }
      return { ok: false, message: WRONG_CODE }
    }
    for (const old of user.factors ?? []) {
      if (old.id !== factorId) await supabase.auth.mfa.unenroll({ factorId: old.id })
    }
    await audit(user.id, 'auth.mfa.enabled')
    const recoveryCode = await issueRecoveryCode(user.id)
    revalidatePath(SECURITY_PATH)
    return { ok: true, recoveryCode }
  } catch (error) {
    return failure(error)
  }
}

export async function newRecoveryCodeAction(code: string): Promise<{ ok: true; recoveryCode: string } | Failure> {
  try {
    const { user } = await currentStaff()
    const result = await verifyCode(user, code)
    if (!result.ok) return result
    const recoveryCode = await issueRecoveryCode(user.id)
    if (!recoveryCode) return { ok: false, message: 'Chưa tạo được mã khôi phục. Vui lòng thử lại.' }
    await audit(user.id, 'auth.mfa.recovery_code_created')
    revalidatePath(SECURITY_PATH)
    return { ok: true, recoveryCode }
  } catch (error) {
    return failure(error)
  }
}

/** Asks for a fresh code, so an unlocked computer alone cannot turn it off. */
export async function turnOffAction(code: string): Promise<{ ok: true } | Failure> {
  try {
    const { user } = await currentStaff()
    const result = await verifyCode(user, code)
    if (!result.ok) return result
    const supabase = await getServerSupabaseClient()
    for (const factor of user.factors ?? []) {
      const { error } = await supabase.auth.mfa.unenroll({ factorId: factor.id })
      if (error) throw error
    }
    await clearRecoveryHash(user.id)
    await supabase.auth.refreshSession()
    await audit(user.id, 'auth.mfa.disabled')
    revalidatePath(SECURITY_PATH)
    return { ok: true }
  } catch (error) {
    return failure(error)
  }
}
