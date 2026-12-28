import { normalizePhone, type InteractionKind, type ManualChannel } from '@/lib/leads/admin-leads'
import { viDate } from '@/lib/leads/lead-email'
import { maskCustomerText } from '@/lib/sales-assistant/privacy'

/**
 * "Dán chat, tạo Lead": pure helpers, client-safe, no I/O. Phones and emails
 * are found by this code, never by the AI, so they still work when the AI is
 * stopped and never leave our server.
 */

/** Leaves room for the heading line in lead_interactions.body (max 4000). */
export const CHAT_MAX = 3800

/** Minh Việt's own numbers: staff often write them in the chat, they are never the customer's. */
export const OWN_PHONES = ['0934368132', '0906001359', '02256627777', '0973421858']
const OWN_EMAIL = /@minhviet[\w-]*\.|^minhviet/i

// Mobile (0/84/+84 then 9 digits) or landline (02 then 9 digits). Exact length, so
// "0912345678 15 triệu" gives the phone only and a 12-digit căn cước gives nothing.
const PHONE = /(?<![\d.,/])(?:(?:\+?84[ .)-]{0,2}(?:\(0\)[ .-]?)?|0)[35789](?:[ .-]?\d){8}|\(?02(?:[ .)-]{0,2}\d){9})(?!\d)/g
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g

const unique = (list: string[]) => [...new Set(list)]
const phoneDigits = (raw: string) => normalizePhone(raw.replace(/\(0\)/, ''))

/** Customers' phones in the order written, as 0xxxxxxxxx; Minh Việt's own numbers left out. */
export const findChatPhones = (text: string) => unique((text.match(PHONE) ?? []).map(phoneDigits)).filter((p) => !OWN_PHONES.includes(p))
export const findChatEmails = (text: string) => unique((text.match(EMAIL) ?? []).map((e) => e.toLowerCase())).filter((e) => !OWN_EMAIL.test(e))

const escape = (v: string) => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const CALLED = '(?:chị|anh|em|cô|chú|bác|bạn|tên|là|c|a|e)'

/**
 * What the AI may see: no phone, email or ID number, and not the customer's
 * name when staff has typed it. A short given name ("Hoa") is only hidden
 * where it is clearly a name, so "Hoa Kỳ" stays a place.
 */
export function maskChat(text: string, customerName = ''): string {
  const name = customerName.normalize('NFC').trim()
  let out = maskCustomerText(text.normalize('NFC').replace(PHONE, '[số điện thoại]'), [name])
  const given = name.split(/\s+/).at(-1) ?? ''
  if (given.length < 2) return out
  out = out.replace(new RegExp(`^[ \\t]*${escape(name)}(?=[ \\t]*(?:$|[:,\\[(]|\\d))`, 'gimu'), '[tên khách]')
  return out.replace(new RegExp(`(?<![\\p{L}])(${CALLED}\\s+)${escape(given)}(?![\\p{L}])(?!\\s+(?:Kỳ|Lư)(?![\\p{L}]))`, 'giu'), '$1[tên khách]')
}

export const LEAD_SERVICES = [
  { key: 'group_tour', label: 'Tour ghép' },
  { key: 'private_tour', label: 'Tour đoàn riêng, MICE' },
  { key: 'flight', label: 'Vé máy bay' },
  { key: 'hotel', label: 'Khách sạn, resort' },
  { key: 'combo', label: 'Combo' },
  { key: 'cruise', label: 'Du thuyền' },
  { key: 'visa', label: 'Visa' },
  { key: 'car', label: 'Thuê xe' },
  { key: 'ticket', label: 'Vé vui chơi' },
  { key: 'insurance', label: 'Bảo hiểm du lịch' },
  { key: 'other', label: 'Dịch vụ khác' },
] as const
export type LeadService = (typeof LEAD_SERVICES)[number]['key']
export const leadService = (key: unknown) => LEAD_SERVICES.find((s) => s.key === key)

/** Trợ lý bán hàng only searches these; for the rest a draft would offer the wrong thing. */
export const canDraftReply = (service: string) => ['', 'group_tour', 'private_tour', 'hotel', 'combo', 'cruise'].includes(service)

/** "Tour ghép: Trung Quốc, 6 người, dịp Tết" */
export const serviceText = (service: string, need: string) => [leadService(service)?.label ?? '', need.trim()].filter(Boolean).join(': ').slice(0, 180)

export const ASK_PHONE = 'Xin số điện thoại của khách'
export const REPLY_CUSTOMER = 'Trả lời khách'

/** The run-log title of a chat read. Fixed: no customer words in the shared log. */
export const CHAT_READ_TITLE = 'Đọc đoạn chat để tạo Lead'

const MINUTE = 60_000
const VN = 7 * 60 * MINUTE
const OPEN = 8 * 60
const CLOSE = 17 * 60 + 30

/** Owner's rule (08/12/2026): answer within 30 working minutes, 8:00–17:30 Monday to Saturday, Vietnam time. */
export function replyDeadline(now: Date, minutes = 30): Date {
  // Shifted so that the UTC getters read Vietnam time.
  const t = new Date(now.getTime() + VN)
  let left = minutes
  for (;;) {
    const at = t.getUTCHours() * 60 + t.getUTCMinutes()
    if (t.getUTCDay() !== 0 && at < CLOSE) {
      const from = Math.max(at, OPEN)
      if (from + left <= CLOSE) {
        t.setUTCHours(0, from + left, 0, 0)
        return new Date(t.getTime() - VN)
      }
      left -= CLOSE - from
    }
    t.setUTCDate(t.getUTCDate() + 1)
    t.setUTCHours(0, 0, 0, 0)
  }
}

/** Where a chat goes in the care history of a customer we already have. */
export const CHANNEL_INTERACTION: Record<ManualChannel, InteractionKind> = { zalo: 'zalo', facebook: 'note', phone: 'call', walk_in: 'meeting', referral: 'note' }

export function chatHistoryText(input: { channelLabel: string; messagedOn: string; service: string; chat: string; post?: { code: string; title: string } | null }): string {
  const head = [`Khách nhắn qua ${input.channelLabel}${input.messagedOn ? ` ngày ${viDate(input.messagedOn)}` : ''}`, input.post ? `Từ bài ${input.post.code} (${input.post.title.slice(0, 120)})` : '', input.service].filter(Boolean).join('. ')
  return `${head}\n${input.chat.trim()}`.trim().slice(0, 4000)
}
