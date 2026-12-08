/**
 * Which image URLs the Share Kit image route may download and resize.
 * Only our own site, our Supabase public storage and the partner image
 * hosts already allowed in next.config.ts: the route must never become a
 * proxy that fetches any URL a caller puts in the query (SSRF).
 */
const PARTNER_HOSTS = ['ambassadorcruise.com', 'sun-ecommerce-cdn.azureedge.net', 'static.vinwonders.com']
const OWN_HOSTS = ['minhviettravel.com', 'www.minhviettravel.com']

/** Absolute URL to fetch, or null when the source is not allowed. `origin` = the Admin's own origin. */
export function resolveShareImageUrl(src: string, origin: string): URL | null {
  if (!src || src.length > 600) return null
  if (src.startsWith('/') && !src.startsWith('//')) {
    if (src.includes('..')) return null
    return new URL(src, origin)
  }
  let url: URL
  try {
    url = new URL(src)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return null
  const host = url.hostname.toLowerCase()
  if (OWN_HOSTS.includes(host) || PARTNER_HOSTS.includes(host)) return url
  if (host.endsWith('.supabase.co') && url.pathname.startsWith('/storage/v1/object/public/')) return url
  return null
}
