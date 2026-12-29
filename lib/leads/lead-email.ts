import type { LeadFormInput } from '@/lib/cms/schema'
import { channelLabel, type Attribution } from '@/lib/attribution/attribution'

type LeadForEmail = LeadFormInput & { source: string; submittedAt: string; [extra: string]: unknown }

export const LEAD_FIELD_LABELS: Record<string, string> = {
  intent: 'Loại khách',
  fullName: 'Họ và tên',
  organization: 'Đơn vị / Doanh nghiệp',
  email: 'Email',
  phone: 'Số điện thoại',
  serviceInterest: 'Nhu cầu quan tâm',
  groupSize: 'Số khách',
  guestType: 'Đối tượng khách',
  extraInterests: 'Cần tư vấn thêm',
  message: 'Lời nhắn',
  aiContext: 'Ngữ cảnh AI Advisor',
  source: 'Form',
  pageTitle: 'Tại trang',
  pageUrl: 'Link trang',
  attribution: 'Nguồn khách',
  landingIntent: 'Chiến dịch',
  serviceType: 'Loại dịch vụ',
  audienceType: 'Đối tượng',
  eventGuestCount: 'Số khách sự kiện',
  eventDate: 'Ngày sự kiện',
  eventLocation: 'Địa điểm sự kiện',
  eventBudget: 'Ngân sách sự kiện',
  stayCheckIn: 'Ngày nhận phòng',
  stayCheckOut: 'Ngày trả phòng',
  stayRooms: 'Số phòng',
  stayAdults: 'Người lớn',
  stayChildren: 'Trẻ em',
  stayChildAges: 'Tuổi trẻ em',
  submittedAt: 'Thời điểm gửi',
  consentMarketing: 'Đồng ý nhận tin',
  messagedOn: 'Ngày khách nhắn',
  askBack: 'Nên hỏi lại khách',
  sharePost: 'Đến từ bài',
}

const INTENT_LABELS: Record<string, string> = { corporate: 'Doanh nghiệp & đoàn thể', individual: 'Khách lẻ & gia đình' }

export function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}

/** "Tour ghép trong nước" when the form sent the label, else the stored value. */
export function serviceInterestText(lead: { serviceInterest: string; serviceInterestLabel?: unknown }): string {
  return typeof lead.serviceInterestLabel === 'string' && lead.serviceInterestLabel ? lead.serviceInterestLabel : lead.serviceInterest
}

/** "2027-01-12" → "12/01/2027" (other text unchanged). */
export function viDate(value: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : value
}

/** One line for sales: "nhận 12/01/2027 · trả 14/01/2027 (2 đêm) · 2 phòng · 4 người lớn · 2 trẻ em (5, 8 tuổi)". */
export function staySummary(lead: Record<string, unknown>): string {
  const text = (key: string) => (typeof lead[key] === 'string' ? (lead[key] as string) : '')
  const checkIn = text('stayCheckIn')
  const checkOut = text('stayCheckOut')
  const nights = checkIn && checkOut ? Math.round((Date.parse(checkOut) - Date.parse(checkIn)) / 86_400_000) : 0
  const ages = text('stayChildAges')
  return [
    checkIn && `nhận ${viDate(checkIn)}`,
    checkOut && `trả ${viDate(checkOut)}${nights > 0 ? ` (${nights} đêm)` : ''}`,
    text('stayRooms') && `${text('stayRooms')} phòng`,
    text('stayAdults') && `${text('stayAdults')} người lớn`,
    text('stayChildren') && `${text('stayChildren')} trẻ em${ages ? ` (${ages})` : ''}`,
    !text('stayChildren') && ages && `tuổi trẻ em: ${ages}`,
  ]
    .filter(Boolean)
    .join(' · ')
}

export function formatLeadValue(key: string, value: unknown): string {
  if (key === 'intent' && typeof value === 'string') return INTENT_LABELS[value] ?? value
  if (key === 'attribution' && value && typeof value === 'object') {
    const { first, last } = value as Attribution
    const bits = [`Lần đầu: ${channelLabel(first.channel)}`, `Lần này: ${channelLabel(last.channel)}`]
    if (last.campaign) bits.push(`Chiến dịch: ${last.campaign}`)
    return bits.join(' · ')
  }
  if (key === 'consentMarketing' && typeof value === 'boolean') return value ? 'Có' : 'Không'
  if ((key === 'stayCheckIn' || key === 'stayCheckOut' || key === 'messagedOn') && typeof value === 'string') return viDate(value)
  if (key === 'submittedAt' && typeof value === 'string') {
    return new Date(value).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })
  }
  return typeof value === 'string' ? value : JSON.stringify(value)
}

/** Builds the notification email the sales inbox receives for one lead. */
export function buildLeadEmail(lead: LeadForEmail): { subject: string; html: string; replyTo: string } {
  const rows = Object.entries({ ...lead, serviceInterest: serviceInterestText(lead) })
    .filter(
      ([key, value]) =>
        key !== 'sessionId' && key !== 'serviceInterestLabel' && key !== 'consentText' && value !== undefined && value !== null && value !== '',
    )
    .map(([key, value]) => {
      const label = escapeHtml(LEAD_FIELD_LABELS[key] ?? key)
      const text = escapeHtml(formatLeadValue(key, value)).replace(/\n/g, '<br>')
      return `<tr><td style="padding:6px 12px 6px 0;color:#555;vertical-align:top;white-space:nowrap"><strong>${label}</strong></td><td style="padding:6px 0">${text}</td></tr>`
    })
    .join('')

  const who = lead.organization ? `${lead.fullName} (${lead.organization})` : lead.fullName
  const subject = `[Lead mới] ${who} · ${serviceInterestText(lead)} · ${lead.phone}`.replace(/[\r\n]+/g, ' ').slice(0, 200)

  const html = `<div style="font-family:Arial,sans-serif;font-size:14px;color:#111">
<p>Có yêu cầu tư vấn mới từ website Minh Việt Travel. Bấm "Trả lời" để phản hồi trực tiếp cho khách.</p>
<table style="border-collapse:collapse">${rows}</table>
</div>`

  return { subject, html, replyTo: lead.email }
}
