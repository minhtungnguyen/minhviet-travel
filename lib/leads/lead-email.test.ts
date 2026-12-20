import { describe, expect, it } from 'vitest'
import { buildLeadEmail, staySummary } from '@/lib/leads/lead-email'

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

  it('shows the label the visitor picked, never the internal code, plus the group fields', () => {
    const { subject, html } = buildLeadEmail({
      ...LEAD,
      serviceInterest: 'foreign-experts',
      serviceInterestLabel: 'Chương trình cho chuyên gia nước ngoài',
      groupSize: '40 khách',
      guestType: 'Chuyên gia, khách Nhật Bản',
      extraInterests: 'Golf, Ẩm thực',
    })
    expect(subject).toContain('Chương trình cho chuyên gia nước ngoài')
    expect(subject).not.toContain('foreign-experts')
    expect(html).not.toContain('foreign-experts')
    expect(html).toContain('Doanh nghiệp &amp; đoàn thể')
    expect(html).toContain('Chuyên gia, khách Nhật Bản')
    expect(html).toContain('Golf, Ẩm thực')
    expect(html).toContain('40 khách')
  })
})

describe('hotel stay fields (audit 20/12, mục G)', () => {
  const stay = { stayCheckIn: '2027-01-12', stayCheckOut: '2027-01-14', stayRooms: '2', stayAdults: '4', stayChildren: '2', stayChildAges: '5, 8 tuổi' }

  it('summarises the stay in one line for sales', () => {
    expect(staySummary(stay)).toBe('nhận 12/01/2027 · trả 14/01/2027 (2 đêm) · 2 phòng · 4 người lớn · 2 trẻ em (5, 8 tuổi)')
    expect(staySummary({})).toBe('')
  })

  it('labels each field in Vietnamese and shows dates as dd/mm/yyyy in the email', () => {
    const { html } = buildLeadEmail({ ...LEAD, ...stay })
    expect(html).toContain('Ngày nhận phòng')
    expect(html).toContain('12/01/2027')
    expect(html).toContain('Tuổi trẻ em')
    expect(html).not.toContain('stayRooms')
  })
})
