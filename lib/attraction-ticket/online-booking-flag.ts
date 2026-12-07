import { AppError } from '@/shared/errors/app-error'

/**
 * Online attraction-ticket booking runs on a mock provider
 * (integrations/attraction-ticket/providers/get-provider.ts) and no page
 * renders the booking panel any more: "Đặt vé" links to vevuichoi.vn.
 * The public API stays closed unless ATTRACTION_TICKET_ONLINE_BOOKING=true
 * is set on purpose (audit nền tảng 2030, backlog B-05), so nobody can
 * create fake orders in attraction_orders through it.
 */
export function isAttractionOnlineBookingEnabled(): boolean {
  return process.env.ATTRACTION_TICKET_ONLINE_BOOKING === 'true'
}

export function assertAttractionOnlineBookingEnabled(): void {
  if (!isAttractionOnlineBookingEnabled()) throw AppError.notFound('route', 'attraction-ticket-online-booking')
}
