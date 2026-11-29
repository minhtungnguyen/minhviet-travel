'use server'

import { newsletterSchema } from '@/lib/cms/schema'
import { deliverToChannels, webhookChannel, type DeliveryChannel } from '@/lib/leads/deliver'

export type NewsletterActionState =
  | { status: 'idle' }
  | { status: 'error'; message: string }
  | { status: 'success'; message: string }

type Subscription = { email: string; subscribedAt: string }

function getNewsletterChannels(): DeliveryChannel<Subscription>[] {
  const url = process.env.NEWSLETTER_WEBHOOK_URL
  return url ? [webhookChannel<Subscription>('webhook', url)] : []
}

/**
 * Only shows success when `NEWSLETTER_WEBHOOK_URL` actually accepted the
 * subscription. Previously an unset webhook still returned "Cảm ơn bạn
 * đã đăng ký" while the email only reached a log line.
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
      ? '[subscribeNewsletterAction] SUBSCRIPTION NOT DELIVERED: NEWSLETTER_WEBHOOK_URL is not configured'
      : '[subscribeNewsletterAction] SUBSCRIPTION NOT DELIVERED: webhook failed',
    { ...(result.status === 'failed' && { failed: result.failed }), subscription },
  )
  return { status: 'error', message: 'Không thể đăng ký lúc này, vui lòng thử lại sau.' }
}
