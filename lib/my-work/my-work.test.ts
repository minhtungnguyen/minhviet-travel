import { describe, expect, it } from 'vitest'
import { buildGroup, endOfVnDay, firstContactDue, isOverdue, sortWork, stepDue, type MyWorkItem } from '@/lib/my-work/my-work'
import { buildWorkflowDigestTelegram } from '@/lib/my-work/workflow-digest'

const item = (id: string, dueAt: string | null, overdue: boolean, title = id): MyWorkItem => ({ id, title, href: `/x/${id}`, dueAt, overdue })

describe('Việc của tôi', () => {
  it('review deadline = 1 working day (Mon–Sat) after the step started', () => {
    expect(stepDue('2026-12-18T09:00:00Z')).toBe('2026-12-19T09:00:00.000Z') // Fri → Sat
    expect(stepDue('2026-12-19T09:00:00Z')).toBe('2026-12-21T09:00:00.000Z') // Sat → Mon
    expect(stepDue(null)).toBeNull()
    expect(stepDue('not a date')).toBeNull()
  })

  it('overdue first, then nearest deadline, then no deadline', () => {
    const sorted = sortWork([item('c', null, false), item('b', '2026-12-20T00:00:00Z', false), item('a', '2026-12-10T00:00:00Z', true), item('d', '2026-12-19T00:00:00Z', false)])
    expect(sorted.map((i) => i.id)).toEqual(['a', 'd', 'b', 'c'])
  })

  it('a group counts all items, shows at most 5, and is skipped when empty', () => {
    const items = Array.from({ length: 7 }, (_, i) => item(String(i), `2026-12-1${i}T00:00:00Z`, i < 2))
    const g = buildGroup('review', '/admin/tin-tuc', items)!
    expect(g).toMatchObject({ label: 'Bài chờ bạn duyệt', total: 7, overdue: 2 })
    expect(g.items).toHaveLength(5)
    expect(buildGroup('review', '/x', [])).toBeNull()
  })

  it('a new lead must be contacted within 30 minutes', () => {
    expect(firstContactDue('2026-12-14T01:00:00Z')).toBe('2026-12-14T01:30:00.000Z')
    expect(isOverdue('2026-12-14T01:30:00.000Z', new Date('2026-12-14T01:31:00Z'))).toBe(true)
    expect(isOverdue(null, new Date())).toBe(false)
  })

  it('"hôm nay" ends at 23:59 Vietnam time', () => {
    expect(endOfVnDay(new Date('2026-12-14T18:00:00Z')).toISOString()).toBe('2026-12-15T16:59:59.999Z') // 01:00 VN on 15/12
    expect(endOfVnDay(new Date('2026-12-14T10:00:00Z')).toISOString()).toBe('2026-12-14T16:59:59.999Z')
  })
})

describe('bản tin 7:30 cho bài viết và Nhập bằng AI', () => {
  it('is skipped when nothing waits', () => {
    expect(buildWorkflowDigestTelegram({ review: [], publish: [], returned: [], aiImport: [] }, 'https://x/admin')).toBeNull()
  })

  it('lists titles with counts and marks overdue, escaping HTML', () => {
    const text = buildWorkflowDigestTelegram(
      { review: [item('1', null, true, 'Sapa <tháng 1>'), item('2', null, false, 'Hà Giang')], publish: [], returned: [], aiImport: [item('3', null, false, 'han-quoc.docx')] },
      'https://minhviettravel.com/admin',
    )!
    expect(text).toContain('Bài chờ duyệt (2, 1 quá hạn)')
    expect(text).toContain('• ⏰ Sapa &lt;tháng 1&gt;')
    expect(text).toContain('Nhập bằng AI chờ duyệt (1)')
    expect(text).not.toContain('Bài đã duyệt')
    expect(text).toContain('https://minhviettravel.com/admin')
  })

  it('adds approved social posts and articles going live today (AI Truyền thông PR1)', () => {
    const text = buildWorkflowDigestTelegram(
      {
        review: [],
        publish: [],
        returned: [],
        aiImport: [],
        socialReady: [item('s1', null, true, 'Facebook: Du xuân 2027')],
        scheduledToday: [item('a1', null, false, '09:00 · Tết ở Seoul')],
      },
      'https://minhviettravel.com/admin',
    )!
    expect(text).toContain('Bài MXH đã duyệt, chờ đăng tay (1, 1 quá hạn)')
    expect(text).toContain('• ⏰ Facebook: Du xuân 2027')
    expect(text).toContain('Bài web hẹn đăng hôm nay (tự lên web) (1)')
    expect(text).toContain('09:00 · Tết ở Seoul')
  })

  it('old callers without the new lists still work', () => {
    expect(buildWorkflowDigestTelegram({ review: [], publish: [], returned: [], aiImport: [], socialReady: [], scheduledToday: [] }, 'https://x/admin')).toBeNull()
  })
})
