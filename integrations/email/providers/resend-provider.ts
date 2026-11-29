import type { EmailMessage, EmailProvider } from '@/integrations/email/contracts/email-provider'

/**
 * Resend (https://resend.com) over its plain HTTPS API, so no SDK
 * dependency is needed. Server-only: the API key must never reach the
 * browser.
 */
export class ResendEmailProvider implements EmailProvider {
  constructor(
    private readonly apiKey: string,
    private readonly from: string,
  ) {}

  async send(message: EmailMessage): Promise<{ providerMessageId: string }> {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${this.apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        from: this.from,
        to: message.to.split(',').map((s) => s.trim()).filter(Boolean),
        subject: message.subject,
        html: message.html,
        ...(message.replyTo && { reply_to: message.replyTo }),
      }),
      signal: AbortSignal.timeout(8000),
    })
    if (!response.ok) {
      const detail = await response.text().catch(() => '')
      throw new Error(`Resend responded with status ${response.status}${detail ? `: ${detail.slice(0, 300)}` : ''}`)
    }
    const data = (await response.json().catch(() => ({}))) as { id?: string }
    return { providerMessageId: data.id ?? 'resend-unknown' }
  }
}
