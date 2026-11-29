import { CONTACT_CLICK_CHANNELS, type ContactClickChannel } from '@/lib/attribution/contact-click'

/**
 * Decides whether a clicked link is a "contact" press, for the one
 * site-wide click listener (components/analytics/attribution-capture.tsx).
 * One listener instead of code in every button, so the header hotline,
 * footer, QR tiles and the floating Zalo/Gọi/Messenger buttons are all
 * counted the same way, including buttons added later.
 *
 * An explicit `data-contact="zalo|phone|messenger|map"` wins (needed for
 * short links like scan.page that hide where they go).
 */
export function contactChannelForLink(href: string, dataContact?: string | null): ContactClickChannel | null {
  if (dataContact) {
    return (CONTACT_CLICK_CHANNELS as readonly string[]).includes(dataContact) ? (dataContact as ContactClickChannel) : null
  }
  if (href.startsWith('tel:')) return 'phone'
  let url: URL
  try {
    url = new URL(href)
  } catch {
    return null
  }
  const host = url.hostname.toLowerCase().replace(/^www\./, '')
  if (/(^|\.)(zalo\.me|zaloapp\.com)$/.test(host)) return 'zalo'
  if (host === 'm.me' || /(^|\.)messenger\.com$/.test(host)) return 'messenger'
  if (host === 'maps.app.goo.gl' || host.startsWith('maps.google.') || (/^google\.[a-z.]+$/.test(host) && url.pathname.startsWith('/maps'))) {
    return 'map'
  }
  return null
}
