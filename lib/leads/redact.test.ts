import { describe, expect, it } from 'vitest'
import { leadLogSummary, maskEmail, maskPhone, subscriptionLogSummary } from '@/lib/leads/redact'

describe('log redaction (B-01)', () => {
  it('masks phone and email', () => {
    expect(maskPhone('0934 368 132')).toBe('***132')
    expect(maskPhone(undefined)).toBeUndefined()
    expect(maskEmail('Ten.Khach@Gmail.com')).toBe('***@gmail.com')
    expect(maskEmail('no-at-sign')).toBe('***')
  })

  it('keeps no name, full phone, full email or message text in a lead summary', () => {
    const lead = {
      fullName: 'Nguyễn Văn A',
      organization: 'Công ty B',
      phone: '0912345678',
      email: 'a.nguyen@congtyb.vn',
      message: 'Đoàn 40 khách, ngân sách riêng',
      source: 'homepage',
      intent: 'corporate',
      pageUrl: 'https://minhviettravel.com/mice?utm_source=x&email=a.nguyen@congtyb.vn',
      submittedAt: '2026-12-07T00:00:00.000Z',
    }
    const text = JSON.stringify(leadLogSummary(lead))
    for (const secret of ['Nguyễn Văn A', 'Công ty B', '0912345678', 'a.nguyen', 'ngân sách', 'utm_source']) {
      expect(text).not.toContain(secret)
    }
    expect(leadLogSummary(lead)).toMatchObject({ source: 'homepage', page: '/mice', phone: '***678', email: '***@congtyb.vn', hasMessage: true })
  })

  it('masks newsletter email', () => {
    expect(JSON.stringify(subscriptionLogSummary({ email: 'x@y.com', subscribedAt: 't' }))).not.toContain('x@y.com')
  })
})
