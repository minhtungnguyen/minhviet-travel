/**
 * Vé vui chơi are sold on Minh Việt's own ticket site, vevuichoi.vn (its
 * own ticketing API). Like /ve-may-bay → minhvietbooking.com, this site
 * only showcases the parks and hands every booking intent over, tagged so
 * analytics can tell which page and button sent the visitor.
 */
export const TICKET_BOOKING_SITE = 'https://vevuichoi.vn'
export const TICKET_BOOKING_SITE_NAME = 'vevuichoi.vn'

export function ticketBookingHref(placement: string, path = '/') {
  const params = new URLSearchParams({
    utm_source: 'minhviettravel.com',
    utm_medium: 'referral',
    utm_campaign: 've-vui-choi',
    utm_content: placement,
  })
  return `${TICKET_BOOKING_SITE}${path}?${params.toString()}`
}
