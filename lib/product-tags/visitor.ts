import { createHash } from 'node:crypto'

/**
 * Who should not be counted, and a privacy-safe "same visitor today" key.
 * Kept free of Next.js imports so it is unit-tested directly.
 */

/** Crawlers, link previews, monitors and headless browsers. Zalo/Facebook in-app browsers are real people and are NOT matched. */
const BOT_RE = /bot\b|bot\/|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|embedly|curl\/|wget|python-requests|axios\/|node-fetch|go-http-client|uptime|monitor|pingdom|semrush|ahrefs/i

export function isBotUserAgent(ua: string | null | undefined): boolean {
  if (!ua || ua.trim().length < 10) return true
  return BOT_RE.test(ua)
}

/** A logged-in staff member (Supabase auth cookie present). Only staff sign in on this site (/login = Đăng nhập nội bộ). */
export function hasStaffSessionCookie(cookieNames: string[]): boolean {
  return cookieNames.some((n) => /^sb-[a-z0-9]+-auth-token(\.\d+)?$/i.test(n))
}

/**
 * Salted hash of IP + browser + Vietnam day: the same person counts once a
 * day per product, and the value cannot be turned back into an IP. Changes
 * every day, and the nightly job deletes rows older than 2 days.
 */
export function visitorHash(ip: string | null, ua: string, day: string, salt: string): string {
  return createHash('sha256').update(`${salt}|${day}|${ip ?? 'no-ip'}|${ua}`).digest('hex').slice(0, 40)
}

export function vnToday(now = new Date()): string {
  return new Date(now.getTime() + 7 * 3600 * 1000).toISOString().slice(0, 10)
}
