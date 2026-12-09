import { createHash } from 'node:crypto'

type HeaderBag = { get(name: string): string | null }

/**
 * The visitor's IP as seen by our own reverse proxy.
 *
 * On the VPS, Nginx sets `X-Real-IP $remote_addr` (overwriting anything the
 * visitor sent) and appends `$remote_addr` to `X-Forwarded-For`
 * (/mnt/project-files/chuyen-vps-bkns/buoc-2-cai-web.md). The FIRST entry of
 * X-Forwarded-For is whatever the visitor typed, so a bot can fake it; the
 * LAST entry is the one our proxy added. Vercel also sets X-Real-IP.
 */
export function getClientIp(h: HeaderBag): string | null {
  const real = h.get('x-real-ip')?.trim()
  if (real) return real
  const forwarded = h.get('x-forwarded-for')
  if (!forwarded) return null
  const parts = forwarded.split(',').map((p) => p.trim()).filter(Boolean)
  return parts.at(-1) ?? null
}

/** Salted so a stored value cannot be turned back into an IP. */
export function hashIp(ip: string): string {
  const salt = process.env.COMMENT_IP_SALT || process.env.SUPABASE_SERVICE_ROLE_KEY || 'mv'
  return createHash('sha256').update(`${salt}|${ip}`).digest('hex')
}
