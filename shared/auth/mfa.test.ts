import { describe, expect, it } from 'vitest'
import { afterRecoveryPath, getMfaMode, hasVerifiedFactor, isDepartmentHeadPosition, isTwoFactorMandatory, needsTwoFactorCode, normalizeTotpCode, readAuthLevel } from '@/shared/auth/mfa'
import { generateRecoveryCode, hashRecoveryCode, matchesRecoveryCode, readRecoveryRecord } from '@/shared/auth/mfa-recovery-code'

const token = (claims: object) => `h.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.s`

describe('two-factor rules', () => {
  it('asks for a code only from people who turned it on and have not typed one', () => {
    const ask = (mode: 'optional' | 'required' | 'off', enrolled: boolean, level: 'aal1' | 'aal2') => needsTwoFactorCode({ mode, enrolled, level })
    expect(ask('optional', true, 'aal1')).toBe(true)
    expect(ask('required', true, 'aal1')).toBe(true)
    expect(ask('optional', true, 'aal2')).toBe(false)
    expect(ask('optional', false, 'aal1')).toBe(false)
    expect(ask('off', true, 'aal1')).toBe(false)
  })

  it('two-factor is required by default, so a missing or misspelled mode cannot relax it', () => {
    expect(getMfaMode('')).toBe('required')
    expect(getMfaMode('optionl')).toBe('required')
    expect(getMfaMode(' Optional ')).toBe('optional')
    expect(getMfaMode('off')).toBe('off')
  })

  it('is mandatory only in required mode, for administrators, leaders and head-of-department roles', () => {
    expect(isTwoFactorMandatory('optional', ['SUPER_ADMIN'])).toBe(false)
    expect(isTwoFactorMandatory('required', ['SALES'])).toBe(false)
    expect(isTwoFactorMandatory('required', ['SALES', 'ADMIN'])).toBe(true)
    for (const role of ['CEO', 'MANAGER', 'SALES_MANAGER', 'OPS_MANAGER', 'CHIEF_ACCOUNTANT']) expect(isTwoFactorMandatory('required', [role])).toBe(true)
  })

  it('knows a department head by level, or by title when the level is missing', () => {
    expect(isDepartmentHeadPosition({ title: 'Trưởng phòng', level: 1 })).toBe(true)
    expect(isDepartmentHeadPosition({ title: ' trưởng phòng Tour'.normalize('NFD'), level: null })).toBe(true)
    expect(isDepartmentHeadPosition({ title: 'Phó phòng', level: 2 })).toBe(false)
    expect(isDepartmentHeadPosition(null)).toBe(false)
  })

  it('reads the level from the token and treats anything unreadable as password only', () => {
    expect(readAuthLevel(token({ aal: 'aal2', name: 'Việt' }))).toBe('aal2')
    expect(readAuthLevel(token({ aal: 'aal1' }))).toBe('aal1')
    for (const bad of [token({}), 'garbage', 'a.%%%.c', '', null, undefined]) expect(readAuthLevel(bad)).toBe('aal1')
  })

  it('an unfinished set-up does not count as turned on', () => {
    expect(hasVerifiedFactor({ factors: [{ status: 'unverified' }] })).toBe(false)
    expect(hasVerifiedFactor({ factors: [{ status: 'unverified' }, { status: 'verified' }] })).toBe(true)
    expect(hasVerifiedFactor(null)).toBe(false)
  })

  it('a recovery code used during a password reset goes back to the reset', () => {
    expect(afterRecoveryPath('/reset-password?lan-dau=1')).toBe('/reset-password?lan-dau=1')
    expect(afterRecoveryPath('/admin/users')).toBe('/admin/bao-mat?khoi-phuc=1')
  })

  it('accepts the code with the space Google Authenticator shows', () => {
    expect(normalizeTotpCode(' 123 456 ')).toBe('123456')
    for (const bad of ['12345', '1234567', '12a456', '']) expect(normalizeTotpCode(bad)).toBeNull()
  })
})

describe('recovery code', () => {
  it('matches however it was copied from paper, and nothing else', () => {
    const code = generateRecoveryCode()
    expect(code).toMatch(/^([0-9A-HJKMNP-TV-Z]{5}-){3}[0-9A-HJKMNP-TV-Z]{5}$/)
    const hash = hashRecoveryCode(code)
    expect(hash).not.toContain(code)
    expect(matchesRecoveryCode(code.toLowerCase().replace(/-/g, ' '), hash)).toBe(true)
    expect(matchesRecoveryCode(code.replace(/0/g, 'O').replace(/1/g, 'I'), hash)).toBe(true)
    expect(matchesRecoveryCode(generateRecoveryCode(), hash)).toBe(false)
  })

  it('never matches when no code is stored', () => {
    expect(matchesRecoveryCode('', null)).toBe(false)
    expect(matchesRecoveryCode('', hashRecoveryCode(''))).toBe(false)
    expect(matchesRecoveryCode(generateRecoveryCode(), undefined)).toBe(false)
  })

  it('reads the stored record and ignores other shapes', () => {
    expect(readRecoveryRecord({ mfa_recovery: { hash: 'ab', created_at: '2026-12-22' } })).toEqual({ hash: 'ab', createdAt: '2026-12-22' })
    expect(readRecoveryRecord({ mfa_recovery: null })).toBeNull()
    expect(readRecoveryRecord({})).toBeNull()
  })
})
