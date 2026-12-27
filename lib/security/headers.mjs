/**
 * Security headers sent with every response (next.config.mjs).
 *
 * The CSP is deliberately short: it closes doors the site never uses and does
 * not limit scripts, because Google Tag Manager loads its own. A script
 * allow-list needs a report-only trial first.
 */
export const SECURITY_HEADERS = [
  // Browsers stay on HTTPS for 30 days. No includeSubDomains or preload:
  // other subdomains are not checked, and browsers remember this value.
  { key: 'Strict-Transport-Security', value: 'max-age=2592000' },
  // No other site may show our pages (Admin login above all) in a frame.
  // X-Frame-Options says the same to old browsers.
  { key: 'Content-Security-Policy', value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'" },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  // Files are used as the type we declare, never guessed.
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  // Other sites see our domain only, not the full address of the page.
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // Never asked for by the site. Photo upload from a phone is not affected.
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
]
