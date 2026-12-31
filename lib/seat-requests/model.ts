import { formatDate, recurrenceRunsOn } from '@/lib/group-tours/derive'
import { nameWithCode } from '@/lib/group-tours/tour-code'
import { replyDeadline } from '@/lib/leads/chat-paste'
import type { WithSeatAsks } from '@/lib/supplier-sheets/seats'
import { escapeTelegramHtml } from '@/lib/telegram'
import type { GroupTour, GroupTourDeparture } from '@/modules/group-tours/schemas/group-tour.schema'

/**
 * "Cần hỏi chỗ nhà cung cấp" (owner 31/12/2026): a supplier that shows no
 * seats is asked for every date a customer wants. One open question per tour
 * and date, however many customers wait for it. Pure, tested.
 */
export type SeatCustomer = { id: string; at: string; guests?: string }
export type SeatRequest = {
  id: string
  tourId: string
  tourName: string
  /** Our code, for staff only: the supplier does not know it. */
  tourCode?: string
  supplierId: string
  supplierName: string
  date: string
  status: 'WAITING' | 'OPEN' | 'FULL'
  seatsLeft?: number
  customers: SeatCustomer[]
  createdAt: string
  askedAt?: string
  answeredAt?: string
  validUntil?: string
}

/** Not answered after this many working minutes (8:00–17:30, Monday to Saturday): the group is reminded once. */
export const REMIND_AFTER_MINUTES = 4 * 60
export const reminderDue = (r: { createdAt: string; askedAt?: string }, now: Date) => replyDeadline(new Date(r.askedAt ?? r.createdAt), REMIND_AFTER_MINUTES) <= now

export const guestsText = (customers: Pick<SeatCustomer, 'guests'>[]) => customers.flatMap((c) => (c.guests ? [/^\d+$/.test(c.guests) ? `${c.guests} khách` : c.guests] : [])).join(' + ')

/** Ready to paste into Zalo. The supplier always calls the tour by our name and date, never by a customer's name. */
export function askMessage(r: { tourName: string; date: string; customers: Pick<SeatCustomer, 'guests'>[] }): string {
  const guests = guestsText(r.customers)
  return `Minh Việt Travel hỏi chỗ tour ${r.tourName}, khởi hành ${formatDate(r.date).dmy}${guests ? `, ${guests}` : ''}. Nhờ anh/chị báo giúp: còn bao nhiêu chỗ, giữ được đến khi nào, và Com mỗi khách.`
}

/** The page said "Liên hệ để biết chỗ" for this date. */
export function mustAsk(tour: Pick<GroupTour, 'departures' | 'recurrence'> & WithSeatAsks, date: string, today: string): boolean {
  if (!tour.askSeats || date < today) return false
  const departure: GroupTourDeparture | undefined = tour.departures.find((d) => d.departureDate === date)
  if (departure) return Boolean(departure.askSeats)
  return Boolean(tour.recurrence && recurrenceRunsOn(tour.recurrence, date) && !tour.seatAnswers?.[date])
}

const e = (text: string) => escapeTelegramHtml(text.replace(/\s+/g, ' ').trim())
const waitingLine = (n: number) => (n ? `👤 ${n} khách đang chờ trả lời` : '')
const link = (siteUrl: string) => `<a href="${siteUrl}/admin/nha-cung-cap/hoi-cho">Mở Admin để ghi kết quả</a>`

/** supplierName is left out when the message goes to the sales group, which may not see suppliers. */
export function taskTelegram(r: Pick<SeatRequest, 'tourName' | 'tourCode' | 'date' | 'customers'>, supplierName: string | undefined, siteUrl: string, late = false): string {
  return [
    late ? '⏰ <b>Hỏi chỗ nhà cung cấp: đã hơn 4 giờ làm việc chưa có kết quả</b>' : '🙋 <b>Cần hỏi chỗ nhà cung cấp</b>',
    supplierName && `🏢 ${e(supplierName)}`,
    `🎫 ${e(nameWithCode(r.tourName, r.tourCode))}`,
    `📅 Khởi hành ${formatDate(r.date).dmy}`,
    waitingLine(r.customers.length),
    '',
    'Tin nhắn soạn sẵn, chạm để chép:',
    `<code>${e(askMessage(r))}</code>`,
    '',
    link(siteUrl),
  ].filter((l) => l !== undefined).join('\n').replace(/\n{3,}/g, '\n\n')
}

/** To the sales group once the supplier has answered. No supplier name, no Com. */
export function resultTelegram(r: Pick<SeatRequest, 'tourName' | 'tourCode' | 'date' | 'status' | 'seatsLeft'>, names: string[], siteUrl: string): string {
  return [
    r.status === 'OPEN' ? `✅ <b>Còn chỗ${r.seatsLeft ? ` (${r.seatsLeft} chỗ)` : ''}</b>` : '⛔ <b>Hết chỗ</b>',
    `🎫 ${e(nameWithCode(r.tourName, r.tourCode))}`,
    `📅 Khởi hành ${formatDate(r.date).dmy}`,
    names.length ? `📞 Báo lại khách: ${names.map(e).join(', ')}` : '',
    r.status === 'OPEN' ? 'Web ghi "Nhận khách" trong 24 giờ. Chỗ chưa được giữ, nên chốt sớm với khách.' : 'Web đã ghi "Hết chỗ" cho ngày này. Gợi ý khách ngày khác.',
    `<a href="${siteUrl}/admin/leads">Mở danh sách khách</a>`,
  ].filter(Boolean).join('\n')
}
