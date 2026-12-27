import { channelLabel, type Attribution } from '@/lib/attribution/attribution'
import type { LeadFormInput } from '@/lib/cms/schema'
import { serviceInterestText, staySummary } from '@/lib/leads/lead-email'

/**
 * Telegram notifier, two groups sharing one bot.
 *
 * Env (set on the VPS in ~/shared/.env.production.local, never in code):
 *   TELEGRAM_BOT_TOKEN    token from @BotFather
 *   TELEGRAM_CHAT_ID      "Nhóm Lead": new customers, lead reminders (sales/CSKH)
 *   TELEGRAM_OPS_CHAT_ID  "Nhóm Vận hành": 7:30 workflow bulletin, AI Import
 *                         breaker and system faults. Empty → falls back to
 *                         TELEGRAM_CHAT_ID so no alert is lost.
 *
 * Like a doorbell wired to the sales room: it rings the moment a customer
 * walks in, while the email is the visitors' book someone reads later.
 */

const TELEGRAM_TIMEOUT_MS = 5000
/** Telegram rejects messages over 4096 characters. */
const TELEGRAM_MAX_LENGTH = 4000

export type TelegramConfig = { botToken: string; chatId: string }

export function getTelegramConfig(env: Record<string, string | undefined> = process.env): TelegramConfig | null {
  const botToken = env.TELEGRAM_BOT_TOKEN?.trim()
  const chatId = env.TELEGRAM_CHAT_ID?.trim()
  return botToken && chatId ? { botToken, chatId } : null
}

/**
 * Config for the operations group. Same bot, different room: when the ops
 * room is not set up yet the message still rings in the lead room.
 */
export function getOpsTelegramConfig(env: Record<string, string | undefined> = process.env): TelegramConfig | null {
  const base = getTelegramConfig(env)
  const opsChatId = env.TELEGRAM_OPS_CHAT_ID?.trim()
  const botToken = env.TELEGRAM_BOT_TOKEN?.trim()
  if (botToken && opsChatId) return { botToken, chatId: opsChatId }
  return base
}

/** Telegram's HTML mode only needs these three escaped. */
export function escapeTelegramHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

export async function sendTelegramMessage(config: TelegramConfig, html: string): Promise<void> {
  const response = await fetch(`https://api.telegram.org/bot${config.botToken}/sendMessage`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      chat_id: config.chatId,
      text: html.length > TELEGRAM_MAX_LENGTH ? `${html.slice(0, TELEGRAM_MAX_LENGTH)}…` : html,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
    }),
    signal: AbortSignal.timeout(TELEGRAM_TIMEOUT_MS),
  })
  if (!response.ok) {
    // Telegram's error body never contains the token; the URL does, so it is not logged.
    let description = ''
    try {
      description = ((await response.json()) as { description?: string }).description ?? ''
    } catch {
      // ignore
    }
    throw new Error(`telegram responded with status ${response.status}${description ? `: ${description}` : ''}`)
  }
}

export type LeadForTelegram = LeadFormInput & {
  source: string
  submittedAt: string
  pageUrl?: string
  pageTitle?: string
  attribution?: Attribution
  [extra: string]: unknown
}

const SERVICE_FALLBACK_TITLE: Record<string, string> = {
  homepage: 'Trang chủ',
  'contact-page': 'Trang Liên hệ',
}

/**
 * The message the sales group receives for a new lead:
 *   🔥 [YÊU CẦU MỚI - TỪ TIKTOK]
 *   👤 Khách hàng: Nguyễn Văn A - 📞 0912 345 678
 *   📌 Tại trang: Tour Trương Gia Giới 5N4Đ
 *   🔗 Link: https://www.minhviettravel.com/...
 */
export function buildLeadTelegramMessage(lead: LeadForTelegram): string {
  const e = (v: string) => escapeTelegramHtml(v.replace(/\s+/g, ' ').trim())
  const last = lead.attribution?.last
  const first = lead.attribution?.first
  // No attribution (storage blocked, old browser): say "website" rather than guess "direct".
  const channel = last ? channelLabel(last.channel).toUpperCase() : 'WEBSITE'

  const lines: string[] = [`🔥 <b>[YÊU CẦU MỚI - TỪ ${e(channel)}]</b>`]
  lines.push(`👤 Khách hàng: <b>${e(lead.fullName)}</b> - 📞 <code>${e(lead.phone)}</code>`)
  if (lead.organization) lines.push(`🏢 Đơn vị: ${e(lead.organization)}`)
  if (lead.email) lines.push(`✉️ Email: ${e(lead.email)}`)
  lines.push(`🧭 Nhu cầu: ${e(serviceInterestText(lead))}`)
  const groupBits = [lead.groupSize, lead.guestType].filter((v): v is string => typeof v === 'string' && v !== '')
  if (groupBits.length > 0) lines.push(`👥 Đoàn: ${e(groupBits.join(' · '))}`)
  if (typeof lead.extraInterests === 'string' && lead.extraInterests) lines.push(`➕ Tư vấn thêm: ${e(lead.extraInterests)}`)

  const pageTitle = lead.pageTitle || SERVICE_FALLBACK_TITLE[lead.source] || lead.source
  lines.push(`📌 Tại trang: ${e(pageTitle)}`)
  if (lead.pageUrl) lines.push(`🔗 Link: ${e(lead.pageUrl)}`)
  // Tour ghép: tên + mã tour, ngày khách chọn, các tour đang so sánh.
  if (lead.serviceType === 'GROUP_TOUR' && lead.aiContext) lines.push(`🎫 Khách chọn: ${e(lead.aiContext.slice(0, 500))}`)

  const eventBits = [
    typeof lead.eventGuestCount === 'string' && lead.eventGuestCount ? `${lead.eventGuestCount} khách` : '',
    typeof lead.eventDate === 'string' && lead.eventDate ? `ngày ${lead.eventDate}` : '',
    typeof lead.eventLocation === 'string' && lead.eventLocation ? lead.eventLocation : '',
    typeof lead.eventBudget === 'string' && lead.eventBudget ? `ngân sách ${lead.eventBudget}` : '',
  ].filter(Boolean)
  if (eventBits.length > 0) lines.push(`📅 Sự kiện: ${e(eventBits.join(' · '))}`)
  const stay = staySummary(lead)
  if (stay) lines.push(`🏨 Lưu trú: ${e(stay)}`)

  if (lead.message) {
    const message = lead.message.length > 600 ? `${lead.message.slice(0, 600)}…` : lead.message
    lines.push(`📝 Lời nhắn: "${e(message)}"`)
  }

  if (last) {
    const parts = [`lần đầu: ${channelLabel(first?.channel)}`, `lần này: ${channelLabel(last.channel)}`]
    if (last.campaign) parts.push(`chiến dịch: ${last.campaign}`)
    lines.push(`🧲 Nguồn khách: ${e(parts.join(' · '))}`)
  }

  const time = new Date(lead.submittedAt).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })
  lines.push(`⏰ ${e(time)}`)
  return lines.join('\n')
}
