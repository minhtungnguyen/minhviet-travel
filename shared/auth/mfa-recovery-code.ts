import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'

/**
 * One-time recovery code for a lost phone. 100 random bits, so a plain
 * SHA-256 is enough to store it and guessing is not practical. Only the
 * hash is kept (Supabase Auth `app_metadata`, writable by the service role
 * only); the code itself is shown once. Using it removes two-factor and
 * the hash together, so it can never work twice.
 */

// No I, L, O, U: easy to copy by hand from paper.
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const LENGTH = 20

export const RECOVERY_METADATA_KEY = 'mfa_recovery'

export function generateRecoveryCode(): string {
  // 256 is a multiple of 32, so the modulo adds no bias.
  const chars = Array.from(randomBytes(LENGTH), (byte) => ALPHABET[byte % 32]).join('')
  return chars.match(/.{5}/g)!.join('-')
}

function normalize(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[\s-]+/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1')
}

export function hashRecoveryCode(code: string): string {
  return createHash('sha256').update(normalize(code)).digest('hex')
}

export function matchesRecoveryCode(code: string, storedHash: string | null | undefined): boolean {
  if (!storedHash || normalize(code).length !== LENGTH) return false
  const given = Buffer.from(hashRecoveryCode(code), 'hex')
  const stored = Buffer.from(storedHash, 'hex')
  return given.length === stored.length && timingSafeEqual(given, stored)
}

export type RecoveryRecord = { hash: string; createdAt: string }

export function readRecoveryRecord(appMetadata: Record<string, unknown> | null | undefined): RecoveryRecord | null {
  const value = appMetadata?.[RECOVERY_METADATA_KEY] as { hash?: unknown; created_at?: unknown } | null | undefined
  if (!value || typeof value.hash !== 'string') return null
  return { hash: value.hash, createdAt: typeof value.created_at === 'string' ? value.created_at : '' }
}
