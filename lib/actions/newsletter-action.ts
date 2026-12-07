'use server'

import { newsletterSchema } from '@/lib/cms/schema'
import { deliverToChannels } from '@/lib/leads/deliver'
import { getNewsletterChannels } from '@/lib/leads/newsletter-channels'
import { subscriptionLogSummary } from '@/lib/leads/redact'

export type NewsletterActionState =
  | { status: 'idle' }
  | { status: 'error'; message: string }
  | { status: 'success'; message: string }

/**
 * Only shows success when at least one channel (sales inbox email,
 * Telegram, or `NEWSLETTER_WEBHOOK_URL`) actually accepted the
 * subscription; see lib/leads/newsletter-channels.ts.
 */
export async function subscribeNewsletterAction(
  _prevState: NewsletterActionState,
  formData: FormData,
): Promise<NewsletterActionState> {
  const parsed = newsletterSchema.safeParse({ email: formData.get('email') })

  if (!parsed.success) {
    return { status: 'error', message: 'Email không hợp lệ, vui lòng kiểm tra lại.' }
  }

  const subscription = { ...parsed.data, subscribedAt: new Date().toISOString() }
  const result = await deliverToChannels(getNewsletterChannels(), subscription)

  if (result.status === 'delivered') {
    return { status: 'success', message: 'Cảm ơn bạn đã đăng ký nhận bản tin.' }
  }

  console.error(
    result.status === 'not_configured'
      ? '[subscribeNewsletterAction] SUBSCRIPTION NOT DELIVERED: no channel configured (RESEND_API_KEY + LEADS_NOTIFY_EMAIL, TELEGRAM_*, or NEWSLETTER_WEBHOOK_URL)'
      : '[subscribeNewsletterAction] SUBSCRIPTION NOT DELIVERED: every channel failed',
    { ...(result.status === 'failed' && { failed: result.failed }), subscription: subscriptionLogSummary(subscription) },
  )
  return { status: 'error', message: 'Không thể đăng ký lúc này, vui lòng thử lại sau.' }
}
