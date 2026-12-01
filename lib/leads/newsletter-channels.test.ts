import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { getNewsletterChannels } from '@/lib/leads/newsletter-channels'

describe('getNewsletterChannels', () => {
  it('has no channel when nothing is configured', () => {
    expect(getNewsletterChannels({})).toEqual([])
  })

  it('uses the sales inbox, Telegram and the webhook when set', () => {
    const names = getNewsletterChannels({
      RESEND_API_KEY: 're_x',
      LEADS_NOTIFY_EMAIL: 'sales@example.com',
      TELEGRAM_BOT_TOKEN: '1:abc',
      TELEGRAM_CHAT_ID: '-100',
      NEWSLETTER_WEBHOOK_URL: 'https://hooks.example.com/n',
    }).map((c) => c.name)
    expect(names).toEqual(['email', 'telegram', 'webhook'])
  })

  it('needs both the Resend key and the notify address for email', () => {
    expect(getNewsletterChannels({ RESEND_API_KEY: 're_x' })).toEqual([])
  })
})
