import { isIP } from 'node:net'

/**
 * Owner Q1 (15/12/2026): staff may paste the hotel's OFFICIAL web page for
 * the AI to read. The server fetches it, so the link is checked first: only
 * http(s) on the normal ports, no user:password, and never an address inside
 * our own network (localhost, the VPS, the cloud metadata address). Like a
 * receptionist who posts letters to street addresses only, never to an
 * office inside the building.
 */

export type UrlCheck = { ok: true; url: URL } | { ok: false; reason: string }

export function checkWebsiteUrl(raw: string): UrlCheck {
  const value = raw.trim()
  if (!value) return { ok: false, reason: 'Chưa nhập link.' }
  let url: URL
  try {
    url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`)
  } catch {
    return { ok: false, reason: 'Link chưa đúng dạng (vd https://www.khachsan.com).' }
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return { ok: false, reason: 'Chỉ nhận link http hoặc https.' }
  if (url.username || url.password) return { ok: false, reason: 'Link không được chứa tên đăng nhập / mật khẩu.' }
  if (url.port && url.port !== '80' && url.port !== '443') return { ok: false, reason: 'Link phải dùng cổng web thông thường.' }
  const host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase()
  if (!host.includes('.') && !isIP(host)) return { ok: false, reason: 'Link phải là tên miền công khai.' }
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    return { ok: false, reason: 'Link phải là trang công khai trên Internet.' }
  }
  if (isIP(host) && !isPublicAddress(host)) return { ok: false, reason: 'Link phải là trang công khai trên Internet.' }
  url.hash = ''
  return { ok: true, url }
}

function ipv4ToInt(ip: string) {
  return ip.split('.').reduce((acc, part) => (acc << 8) + Number(part), 0) >>> 0
}

const V4_BLOCKED: [string, number][] = [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
]

/** True only for an address on the public Internet. */
export function isPublicAddress(address: string): boolean {
  const kind = isIP(address)
  if (kind === 4) {
    const value = ipv4ToInt(address)
    return !V4_BLOCKED.some(([base, bits]) => {
      const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0
      return (value & mask) === (ipv4ToInt(base) & mask)
    })
  }
  if (kind === 6) {
    const a = address.toLowerCase()
    if (a === '::' || a === '::1') return false
    // IPv4-mapped (::ffff:10.0.0.1) → check the IPv4 part.
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(a)
    if (mapped) return isPublicAddress(mapped[1])
    if (/^f[cd]/.test(a)) return false // unique local
    if (/^fe[89ab]/.test(a)) return false // link local
    if (/^ff/.test(a)) return false // multicast
    if (a.startsWith('2001:db8')) return false // documentation
    if (a.startsWith('64:ff9b')) return false // NAT64 (could reach private IPv4)
    return true
  }
  return false
}

/** Readable text of an HTML page: scripts, styles, menus and footers dropped; at most `max` characters. */
export function pageToText(html: string, max = 60_000): string {
  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1]?.trim() ?? ''
  const description = /<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i.exec(html)?.[1]?.trim() ?? ''
  const body = html
    .replace(/<(head|script|style|noscript|svg|iframe|template|nav|footer|form)\b[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|section|article|li|h[1-6]|tr|table|ul|ol)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '- ')
    .replace(/<\/(td|th)>/gi, ' | ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
  const lines = body
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
  const seen = new Set<string>()
  const unique = lines.filter((line) => (seen.has(line) ? false : (seen.add(line), true)))
  return [title, description, ...unique].filter(Boolean).join('\n').slice(0, max)
}
