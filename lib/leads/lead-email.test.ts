import { describe, expect, it } from 'vitest'
import { buildLeadEmail } from '@/lib/leads/lead-email'

const LEAD = {
  intent: 'corporate' as const,
  fullName: 'Nguyễn Văn A',
  organization: 'Công ty <script>X</script>',
  email: 'khach@example.com',
  phone: '0900000000',
  serviceInterest: 'MICE & Sự kiện',
  message: 'Dòng 1\nDòng 2',
  source: 'contact-page',
  landingIntent: undefined,
  submittedAt: '2026-11-29T03:00:00.000Z',
}

describe('buildLeadEmail', () => {
  it('puts the customer in reply-to and the key facts in the subject', () => {
    const email = buildLeadEmail(LEAD)
    expect(email.replyTo).toBe('khach@example.com')
    expect(email.subject).toContain('Nguyễn Văn A')
    expect(email.subject).toContain('0900000000')
  })

  it('escapes HTML from visitor input and skips empty fields', () => {
    const { html } = buildLeadEmail(LEAD)
    expect(html).not.toContain('<script>')
    expect(html).toContain('&lt;script&gt;')
    expect(html).toContain('Dòng 1<br>Dòng 2')
    expect(html).toContain('Doanh nghiệp')
    expect(html).not.toContain('Chiến dịch')
  })
})
