/**
 * Builds the one-time link an admin copies to a new / returning staff
 * member (Zalo, in person). The link carries only Supabase's *hashed*
 * one-time token: it is useless once used or expired, and the raw token
 * never leaves Supabase. `/auth/confirm` exchanges it for a session and
 * sends the person to set their own password — nobody else ever sees or
 * types it.
 */
export type StaffLinkType = 'invite' | 'recovery'

export function buildStaffLink(
  appUrl: string,
  tokenHash: string,
  type: StaffLinkType,
  firstTime: boolean = type === 'invite',
): string {
  const base = appUrl.replace(/\/+$/, '')
  const params = new URLSearchParams({
    token_hash: tokenHash,
    type,
    next: firstTime ? '/reset-password?lan-dau=1' : '/reset-password',
  })
  return `${base}/auth/confirm?${params.toString()}`
}

export function resolveAppUrl(): string {
  return (process.env.APP_URL || 'https://minhviettravel.com').replace(/\/+$/, '')
}

/** Lower-cases and trims; rejects anything that is not a plain single address. */
export function normalizeStaffEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase()
  if (email.length > 254) return null
  if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[a-z]{2,}$/.test(email)) return null
  return email
}
