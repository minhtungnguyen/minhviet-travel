import { describe, expect, it } from 'vitest'
import { buildDigestTelegram, workReminder } from '@/lib/leads/lead-reminders'
import { filterWorkItems, groupByLead, parseWorkFilters, rowToWorkItem, sortWorkItems, workDue, workItemInputSchema, workQuery, workStats } from '@/lib/work-items/work-items'

const NOW = new Date('2027-01-05T03:00:00Z') // 10:00 in Vietnam
const ME = '11111111-1111-4111-8111-111111111111'
const OTHER = '22222222-2222-4222-8222-222222222222'
const LEAD = '33333333-3333-4333-8333-333333333333'
const row = (id: string, over: Record<string, unknown> = {}) => rowToWorkItem({ id, kind: 'promise', title: `Việc ${id}`, status: 'open', source: 'manual', assigned_to: ME, due_at: '2027-01-05T08:00:00Z', created_at: '2027-01-04T00:00:00Z', ...over })
const none = parseWorkFilters({})

const items = [
  row('today'),
  row('late', { due_at: '2027-01-04T08:00:00+00:00', assigned_to: OTHER, title: 'Gửi báo giá Đài Loan' }),
  row('nodate', { due_at: null, assigned_to: null, kind: 'need' }),
  row('later', { due_at: '2027-01-09T08:00:00Z', submission_id: LEAD, lead: { full_name: 'Khách Giả' }, customer_name: 'tên cũ' }),
  row('done', { status: 'done', closed_at: '2027-01-03T00:00:00Z', submission_id: LEAD }),
]

describe('Lời hứa & việc cần làm', () => {
  it('orders by deadline, no date after them, closed rows last', () => {
    expect(sortWorkItems(items).map((i) => i.id)).toEqual(['late', 'today', 'later', 'nodate', 'done'])
  })

  it('a closed row is never overdue', () => {
    expect(workDue(items[1], NOW)).toBe('overdue')
    expect(workDue({ ...items[1], status: 'done' }, NOW)).toBe('none')
  })

  it('counts open rows only', () => {
    expect(workStats(items, ME, NOW)).toEqual({ open: 4, overdue: 1, today: 1, mine: 2, unassigned: 1 })
  })

  it('filters by address and searches without accents', () => {
    const ids = (params: Record<string, string>) => filterWorkItems(items, parseWorkFilters(params), ME, NOW).map((i) => i.id)
    expect(ids({ q: 'dai loan' })).toEqual(['late'])
    expect(ids({ phu_trach: 'me' })).toEqual(['today', 'later'])
    expect(ids({ phu_trach: 'none' })).toEqual(['nodate'])
    expect(ids({ han: 'qua-han' })).toEqual(['late'])
    expect(ids({ tt: 'xong' })).toEqual(['done'])
    expect(parseWorkFilters({ phu_trach: 'x', loai: 'x', tt: 'x', han: 'x' })).toEqual(none)
    expect(workQuery(parseWorkFilters({ loai: 'need', trang: '2' }))).toMatchObject({ loai: 'need', trang: '2' })
  })

  it('takes the name from the lead and groups by lead, open first', () => {
    expect(items[3].customerName).toBe('Khách Giả')
    expect(groupByLead(items)[LEAD].map((i) => i.id)).toEqual(['later', 'done'])
  })

  it('needs a task and a due time', () => {
    const ok = { kind: 'promise' as const, title: ' Gửi giá ', dueAt: '2027-01-06T10:00:00.000Z', assignedTo: ME }
    expect(workItemInputSchema.parse(ok).title).toBe('Gửi giá')
    expect(workItemInputSchema.safeParse({ ...ok, dueAt: '' }).success).toBe(false)
    expect(workItemInputSchema.safeParse({ ...ok, title: '  ' }).success).toBe(false)
    expect(workItemInputSchema.safeParse({ ...ok, assignedTo: 'x' }).success).toBe(false)
  })

  it('the Telegram line hides phone numbers and links to the board', () => {
    const r = workReminder(row('p', { title: 'Gọi 0900 000 123 báo giá', source_label: 'Nhóm Zalo đoàn A' }))
    const text = buildDigestTelegram([], [r], { [ME]: 'Lan' }, 'https://x.test/admin/leads', 'https://x.test/admin/viec')!
    expect(text).toContain('<b>Nhóm Zalo đoàn A</b> (Lời hứa): Gọi [số điện thoại] báo giá')
    expect(text).not.toContain('0900')
    expect(text).toContain('https://x.test/admin/viec')
  })
})
