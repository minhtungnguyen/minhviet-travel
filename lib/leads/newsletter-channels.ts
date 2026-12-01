import 'server-only'
import { webhookChannel, type DeliveryChannel } from '@/lib/leads/deliver'
import { DEFAULT_LEADS_EMAIL_FROM } from '@/lib/leads/lead-channels'
import { escapeHtml } from '@/lib/leads/lead-email'
import { ResendEmailProvider } from '@/integrations/email/providers/resend-provider'
import { escapeTelegramHtml, getTelegramConfig, sendTelegramMessage } from '@/lib/telegram'

export type NewsletterSubscription = { email: string; subscribedAt: string }

function formatTime(iso: string): string {
  return new Date(iso).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })
}

/**
 * Where a footer "Đăng ký nhận bản tin" goes (brief item 11: every form on
 * the site must actually send). Before, only NEWSLETTER_WEBHOOK_URL was
 * tried, and production has none, so every visitor saw "Không thể đăng ký".
 * Now the same channels that already carry leads are used too: the sales
 * inbox (Resend → LEADS_NOTIFY_EMAIL) and the Telegram group, plus the
 * optional webhook. Not written to form_submissions on purpose: an email
 * alone is not a sales lead and would clutter Admin → Khách hàng tiềm năng.
 */
export function getNewsletterChannels(env: Record<string, string | undefined> = process.env): DeliveryChannel<NewsletterSubscription>[] {
  const channels: DeliveryChannel<NewsletterSubscription>[] = []

  const resendKey = env.RESEND_API_KEY
  const notifyTo = env.LEADS_NOTIFY_EMAIL
  if (resendKey && notifyTo) {
    const provider = new ResendEmailProvider(resendKey, env.LEADS_EMAIL_FROM || DEFAULT_LEADS_EMAIL_FROM)
    channels.push({
      name: 'email',
      async deliver(sub) {
        await provider.send({
          to: notifyTo,
          subject: `[Bản tin] Đăng ký mới: ${sub.email}`,
          html: `<p>Có khách vừa đăng ký nhận bản tin trên website.</p><p><strong>Email:</strong> ${escapeHtml(sub.email)}<br><strong>Thời gian:</strong> ${escapeHtml(formatTime(sub.subscribedAt))}</p>`,
          replyTo: sub.email,
        })
      },
    })
  }

  const telegram = getTelegramConfig(env)
  if (telegram) {
    channels.push({
      name: 'telegram',
      async deliver(sub) {
        await sendTelegramMessage(
          telegram,
          `<b>Đăng ký bản tin mới</b>\nEmail: ${escapeTelegramHtml(sub.email)}\nLúc: ${escapeTelegramHtml(formatTime(sub.subscribedAt))}`,
        )
      },
    })
  }

  const webhookUrl = env.NEWSLETTER_WEBHOOK_URL
  if (webhookUrl) channels.push(webhookChannel<NewsletterSubscription>('webhook', webhookUrl))

  return channels
}
