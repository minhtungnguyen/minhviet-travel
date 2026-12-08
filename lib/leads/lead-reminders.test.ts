import { describe, expect, it } from 'vitest'
import { bucketReminders, buildAssignedTelegram, buildDigestTelegram, buildPersonalDigestEmail, buildSoonTelegram, type ReminderLead } from '@/lib/leads/lead-reminders'

const now = new Date('2026-12-07T03:00:00Z') // 10:00 giờ VN
const lead = (id: string, dueAt: string, assignedTo = 'u1'): ReminderLead => ({ id, fullName: `Khách ${id}`, service: 'Tour Sapa', nextAction: 'Gọi lại <báo giá>', dueAt, assignedTo })

describe('nhắc việc', () => {
  it('buckets overdue / today (VN) / soon', () => {
    const { overdue, today, soon } = bucketReminders(
      [lead('late', '2026-12-07T02:00:00Z'), lead('in1h', '2026-12-07T04:00:00Z'), lead('tonight', '2026-12-07T16:30:00Z'), lead('tomorrow', '2026-12-07T17:30:00Z')],
      now,
    )
    expect(overdue.map((l) => l.id)).toEqual(['late'])
    expect(today.map((l) => l.id)).toEqual(['in1h', 'tonight'])
    expect(soon.map((l) => l.id)).toEqual(['in1h'])
  })

  it('digest groups by assignee, escapes HTML, no phone', () => {
    const msg = buildDigestTelegram([lead('a', '2026-12-07T02:00:00Z', 'u1')], [lead('b', '2026-12-07T09:00:00Z', '')], { u1: 'Lan' }, 'https://x.test/admin/leads')
    expect(msg).toContain('Quá hạn (1)')
    expect(msg).toContain('👤 Lan')
    expect(msg).toContain('👤 Chưa giao')
    expect(msg).toContain('&lt;báo giá&gt;')
    expect(msg).not.toMatch(/09\d{8}/)
  })

  it('nothing to send gives null', () => {
    expect(buildDigestTelegram([], [], {}, 'u')).toBeNull()
    expect(buildPersonalDigestEmail('Lan', [], [], 'u')).toBeNull()
  })

  it('soon / assigned / email builders', () => {
    expect(buildSoonTelegram(lead('a', '2026-12-07T04:00:00Z'), 'Lan', 'u')).toContain('SẮP ĐẾN HẠN')
    expect(buildAssignedTelegram('Khách <A>', 'Visa', 'Lan', 'CEO', 'u')).toContain('Khách &lt;A&gt;')
    const mail = buildPersonalDigestEmail('Lan', [lead('a', '2026-12-07T02:00:00Z')], [], 'https://x.test')
    expect(mail?.subject).toBe('[Nhắc việc] 1 quá hạn, 0 hẹn hôm nay')
    expect(mail?.html).toContain('&lt;báo giá&gt;')
  })
})
