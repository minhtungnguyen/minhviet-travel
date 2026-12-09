import { describe, expect, it } from 'vitest'
import { assigneeLabel, countLeads, DEFAULT_LOST_REASONS, formatVnd, lostReasonBreakdown, parseVnd, pipelineConfigFromRows, pipelineSummary, SALES_STAGES, csvCell, dueState, filterLeads, isInteractionKind, localDuplicates, manualSourceLabel, normalizePhone, parseSourceFilter, sourceFilterLabel, leadMatches, leadsToCsv, parseAssigneeFilter, parseLeadTab, rowToAdminLead, zaloPhone } from '@/lib/leads/admin-leads'

const row = (over: Record<string, unknown> = {}) => ({
  id: 'a1',
  submitted_at: '2026-12-05T08:14:15Z',
  submission_type: 'corporate',
  full_name: 'Nguyễn Văn Đạt',
  phone: '0912345678',
  email: 'dat@example.com',
  source_url: 'https://minhviettravel.vn/mice',
  page_title: 'MICE',
  utm_campaign: 'tet2027',
  last_channel: 'google_search',
  status: 'NEW',
  sales_stage: 'new',
  is_read: false,
  payload: {
    organization: 'Công ty ABC',
    serviceInterest: 'mice',
    serviceInterestLabel: 'Sự kiện & MICE',
    groupSize: '120',
    message: 'Cần báo giá',
    formSource: 'mice-form',
    sessionId: 'secret-session',
    attribution: { first: { channel: 'facebook' }, last: { channel: 'google_search' } },
  },
  ...over,
})

describe('rowToAdminLead', () => {
  it('shows why the website filed a lead under Spam, and hides the spam/IP fields from details', () => {
    const payload = { message: 'x', spamCheck: { auto: true, reasons: ['Gửi quá nhanh (1.0 giây sau khi mở trang)'] }, ipHash: 'abc' }
    const lead = rowToAdminLead(row({ status: 'SPAM', payload }))
    expect(lead.autoSpamReasons).toEqual(['Gửi quá nhanh (1.0 giây sau khi mở trang)'])
    expect(lead.details.map((d) => d.label)).not.toContain('spamCheck')
    expect(lead.details.map((d) => d.label)).not.toContain('ipHash')
    // Staff pressed "Không phải spam": no more red badge.
    expect(rowToAdminLead(row({ status: 'NEW', payload })).autoSpamReasons).toEqual([])
  })

  it('maps columns and payload, prefers the service label', () => {
    const lead = rowToAdminLead(row())
    expect(lead.fullName).toBe('Nguyễn Văn Đạt')
    expect(lead.organization).toBe('Công ty ABC')
    expect(lead.service).toBe('Sự kiện & MICE')
    expect(lead.intent).toBe('Doanh nghiệp & đoàn thể')
    expect(lead.channel).toBe('Google Search')
    expect(lead.stage).toBe('new')
    expect(lead.isSpam).toBe(false)
  })

  it('lists every sent field once and never the session id', () => {
    const labels = rowToAdminLead(row()).details.map((d) => d.label)
    expect(labels).toContain('Số khách')
    expect(labels).toContain('Nguồn khách')
    expect(labels.filter((l) => l === 'Nhu cầu quan tâm')).toHaveLength(1)
    expect(JSON.stringify(rowToAdminLead(row()).details)).not.toContain('secret-session')
  })

  it('falls back to "new" for an unknown stage and survives an empty payload', () => {
    const lead = rowToAdminLead(row({ sales_stage: 'weird', payload: null }))
    expect(lead.stage).toBe('new')
    expect(lead.service).toBe('')
  })
})

describe('filtering and counts', () => {
  const leads = [
    rowToAdminLead(row()),
    rowToAdminLead(row({ id: 'b', sales_stage: 'contacted', is_read: true, full_name: 'Trần Thị B', phone: '0987000111' })),
    rowToAdminLead(row({ id: 'c', status: 'SPAM' })),
  ]

  it('keeps spam out of normal tabs', () => {
    expect(filterLeads(leads, 'all').map((l) => l.id)).toEqual(['a1', 'b'])
    expect(filterLeads(leads, 'spam').map((l) => l.id)).toEqual(['c'])
    expect(filterLeads(leads, 'new').map((l) => l.id)).toEqual(['a1'])
  })

  it('filters unread and searches without accents or by phone digits', () => {
    expect(filterLeads(leads, 'all', { unreadOnly: true }).map((l) => l.id)).toEqual(['a1'])
    expect(leadMatches(leads[0], 'dat')).toBe(true)
    expect(leadMatches(leads[1], '0987 000')).toBe(true)
    expect(leadMatches(leads[1], 'abc xyz')).toBe(false)
  })

  it('counts per tab', () => {
    expect(countLeads(leads)).toEqual({ new: 1, contacted: 1, quoted: 0, negotiating: 0, won: 0, lost: 0, all: 2, spam: 1, unread: 1, unassigned: 2, overdue: 0 })
  })

  it('defaults to the "new" tab', () => {
    expect(parseLeadTab('won')).toBe('won')
    expect(parseLeadTab('nope')).toBe('new')
    expect(parseLeadTab(undefined)).toBe('new')
  })
})

describe('CSV', () => {
  it('escapes quotes and neutralises formulas', () => {
    expect(csvCell('a "b"')).toBe('"a ""b"""')
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`)
    expect(csvCell('+84912')).toBe(`"'+84912"`)
  })

  it('starts with a BOM and a Vietnamese header row', () => {
    const csv = leadsToCsv([rowToAdminLead(row())])
    expect(csv.startsWith('﻿"Thời điểm gửi"')).toBe(true)
    expect(csv.split('\r\n')).toHaveLength(3)
    expect(csv).toContain('"Công ty ABC"')
  })
})

describe('zaloPhone', () => {
  it('turns a VN mobile into 84…', () => {
    expect(zaloPhone('0912 345 678')).toBe('84912345678')
    expect(zaloPhone('84912345678')).toBe('84912345678')
    expect(zaloPhone('123')).toBeNull()
  })
})

describe('người phụ trách (assignee)', () => {
  const ME = '11111111-1111-4111-8111-111111111111'
  const OTHER = '22222222-2222-4222-8222-222222222222'
  const leads = [
    rowToAdminLead(row({ id: 'mine', assigned_to: ME, assigned_at: '2026-12-06T01:00:00Z' })),
    rowToAdminLead(row({ id: 'other', assigned_to: OTHER })),
    rowToAdminLead(row({ id: 'open', assigned_to: null })),
  ]

  it('maps assigned_to, empty when unassigned', () => {
    expect(leads[0].assignedTo).toBe(ME)
    expect(leads[0].assignedAt).toBe('2026-12-06T01:00:00Z')
    expect(leads[2].assignedTo).toBe('')
  })

  it('parses the filter, anything unknown means everyone', () => {
    expect(parseAssigneeFilter('me')).toBe('me')
    expect(parseAssigneeFilter('none')).toBe('none')
    expect(parseAssigneeFilter(OTHER)).toBe(OTHER)
    expect(parseAssigneeFilter('x; drop')).toBe('all')
    expect(parseAssigneeFilter(undefined)).toBe('all')
  })

  it('filters by me / none / one person', () => {
    const ids = (a: string) => filterLeads(leads, 'all', { assignee: a, me: ME }).map((l) => l.id)
    expect(ids('all')).toEqual(['mine', 'other', 'open'])
    expect(ids('me')).toEqual(['mine'])
    expect(ids('none')).toEqual(['open'])
    expect(ids(OTHER)).toEqual(['other'])
    expect(filterLeads(leads, 'all', { assignee: 'me', me: '' })).toEqual([])
  })

  it('counts unassigned and labels names', () => {
    expect(countLeads(leads).unassigned).toBe(1)
    expect(assigneeLabel('', {})).toBe('Chưa giao')
    expect(assigneeLabel(ME, { [ME]: 'Lan' })).toBe('Lan')
    expect(assigneeLabel(OTHER, {})).toBe('Nhân viên khác')
  })

  it('CSV has the assignee column', () => {
    const csv = leadsToCsv(leads, { [ME]: 'Lan' })
    expect(csv.split('\r\n')[0]).toContain('"Người phụ trách"')
    expect(csv).toContain('"Lan"')
    expect(csv).toContain('"Chưa giao"')
  })
})

describe('bước tiếp theo & hạn xử lý', () => {
  const now = new Date('2026-12-07T03:00:00Z') // 10:00 giờ Việt Nam
  const lead = (over: Record<string, unknown>) => rowToAdminLead(row(over))

  it('maps the follow-up columns', () => {
    const l = lead({ next_action: 'Gửi báo giá', next_action_due_at: '2026-12-07T09:00:00Z', last_contacted_at: '2026-12-06T02:00:00Z' })
    expect(l.nextAction).toBe('Gửi báo giá')
    expect(l.nextActionDueAt).toBe('2026-12-07T09:00:00Z')
    expect(l.lastContactedAt).toBe('2026-12-06T02:00:00Z')
  })

  it('classifies due dates in Vietnam time', () => {
    expect(dueState(lead({ next_action_due_at: null }), now)).toBe('none')
    expect(dueState(lead({ next_action_due_at: '2026-12-07T02:59:00Z' }), now)).toBe('overdue')
    expect(dueState(lead({ next_action_due_at: '2026-12-07T16:59:00Z' }), now)).toBe('today') // 23:59 VN
    expect(dueState(lead({ next_action_due_at: '2026-12-07T17:00:00Z' }), now)).toBe('upcoming') // 00:00 VN next day
  })

  it('closed or spam leads are never overdue', () => {
    expect(dueState(lead({ next_action_due_at: '2026-12-01T00:00:00Z', sales_stage: 'won' }), now)).toBe('none')
    expect(dueState(lead({ next_action_due_at: '2026-12-01T00:00:00Z', sales_stage: 'lost' }), now)).toBe('none')
    expect(dueState(lead({ next_action_due_at: '2026-12-01T00:00:00Z', status: 'SPAM' }), now)).toBe('none')
  })

  it('filters and counts overdue', () => {
    const leads = [lead({ id: 'late', next_action_due_at: '2026-12-06T00:00:00Z' }), lead({ id: 'ok', next_action_due_at: '2026-12-09T00:00:00Z' })]
    expect(filterLeads(leads, 'all', { overdueOnly: true, now }).map((l) => l.id)).toEqual(['late'])
    expect(countLeads(leads, now).overdue).toBe(1)
  })

  it('interaction kinds are validated', () => {
    expect(isInteractionKind('zalo')).toBe(true)
    expect(isInteractionKind('sms')).toBe(false)
  })

  it('CSV has next step columns', () => {
    const csv = leadsToCsv([lead({ next_action: 'Gọi lại', next_action_due_at: '2026-12-08T02:00:00Z' })])
    expect(csv.split('\r\n')[0]).toContain('"Bước tiếp theo"')
    expect(csv).toContain('"Gọi lại"')
  })
})

describe('nhập tay & chống trùng', () => {
  it('normalizes phones like the database', () => {
    expect(normalizePhone('+84 912 345 678')).toBe('0912345678')
    expect(normalizePhone('0912.345.678')).toBe('0912345678')
    expect(normalizePhone('84912345678')).toBe('0912345678')
  })

  it('finds duplicates by phone or email, ignores spam/merged/short phones', () => {
    const leads = [
      rowToAdminLead(row({ id: 'old', submitted_at: '2026-12-01T00:00:00Z', phone: '+84 912 345 678', email: 'a@x.test' })),
      rowToAdminLead(row({ id: 'new', submitted_at: '2026-12-05T00:00:00Z', phone: '0912345678', email: '' })),
      rowToAdminLead(row({ id: 'mail', submitted_at: '2026-12-06T00:00:00Z', phone: '0900000999', email: ' A@X.test ' })),
      rowToAdminLead(row({ id: 'spam', phone: '0912345678', status: 'SPAM' })),
      rowToAdminLead(row({ id: 'merged', phone: '0912345678', duplicate_of: 'old' })),
      rowToAdminLead(row({ id: 'short1', phone: '123', email: '' })),
      rowToAdminLead(row({ id: 'short2', phone: '123', email: '' })),
    ]
    const d = localDuplicates(leads)
    expect(d.new).toEqual(['old'])
    expect(d.old).toEqual(['new', 'mail'])
    expect(d.mail).toEqual(['old'])
    expect(d.spam).toBeUndefined()
    expect(d.short1).toBeUndefined()
  })

  it('merged leads leave the working tabs but stay in Tất cả', () => {
    const leads = [rowToAdminLead(row({ id: 'm', duplicate_of: 'x' }))]
    expect(filterLeads(leads, 'new')).toEqual([])
    expect(filterLeads(leads, 'all')).toHaveLength(1)
    expect(countLeads(leads).all).toBe(0)
  })

  it('manual leads show their source label as the channel', () => {
    const l = rowToAdminLead(row({ source_label: 'Zalo cá nhân - Lan', created_by: 'u1' }))
    expect(l.channel).toBe('Zalo cá nhân - Lan')
    expect(manualSourceLabel('zalo', 'Lan')).toBe('Zalo cá nhân - Lan')
    expect(manualSourceLabel('facebook', '  ')).toBe('Facebook cá nhân - nhân viên')
  })
})

describe('đồng ý nhận tin & nguồn', () => {
  it('maps consent and source key', () => {
    const l = rowToAdminLead(row({ consent_marketing: true, consent_marketing_at: '2026-12-07T01:00:00Z' }))
    expect(l.consentMarketing).toBe(true)
    expect(l.channelKey).toBe('google_search')
    expect(rowToAdminLead(row({ source_label: 'Zalo cá nhân - Lan' })).channelKey).toBe('manual')
    expect(rowToAdminLead(row({})).consentMarketing).toBe(false)
  })

  it('filters by source and consent', () => {
    const leads = [
      rowToAdminLead(row({ id: 'g', consent_marketing: true })),
      rowToAdminLead(row({ id: 'z', last_channel: 'zalo' })),
      rowToAdminLead(row({ id: 'm', source_label: 'Zalo cá nhân - Lan' })),
    ]
    expect(filterLeads(leads, 'all', { source: 'zalo' }).map((l) => l.id)).toEqual(['z'])
    expect(filterLeads(leads, 'all', { source: 'manual' }).map((l) => l.id)).toEqual(['m'])
    expect(filterLeads(leads, 'all', { consentOnly: true }).map((l) => l.id)).toEqual(['g'])
    expect(parseSourceFilter('hack')).toBe('all')
    expect(sourceFilterLabel('manual')).toBe('Nhập tay (chat cá nhân)')
  })
})

describe('pipeline (CRM tháng 2)', () => {
  const lead = (over: Record<string, unknown>) => rowToAdminLead(row(over))

  it('has six stages, never says "thua"', () => {
    expect(SALES_STAGES).toEqual(['new', 'contacted', 'quoted', 'negotiating', 'won', 'lost'])
    const cfg = pipelineConfigFromRows([])
    expect(Object.values(cfg.labels).join(' ').toLowerCase()).not.toContain('thua')
    expect(cfg.labels.lost).toBe('Khách không mua')
    expect(cfg.lostReasons).toEqual([...DEFAULT_LOST_REASONS])
  })

  it('reads labels and reasons from settings, ignoring blanks and unknown keys', () => {
    const cfg = pipelineConfigFromRows([
      { key: 'leads.stage_label_quoted', value: 'Đã báo giá' },
      { key: 'leads.stage_label_won', value: '   ' },
      { key: 'leads.stage_label_bogus', value: 'X' },
      { key: 'leads.lost_reasons', value: 'Giá cao; Không liên lạc được ;Giá cao;' },
    ])
    expect(cfg.labels.quoted).toBe('Đã báo giá')
    expect(cfg.labels.won).toBe('Đã chốt')
    expect(cfg.lostReasons).toEqual(['Giá cao', 'Không liên lạc được'])
  })

  it('maps new columns and counts the new stages', () => {
    const l = lead({ sales_stage: 'lost', lost_reason: 'Giá cao', lost_note: 'hẹn quý sau', stage_changed_at: '2026-12-08T01:00:00Z' })
    expect([l.stage, l.lostReason, l.lostNote, l.stageChangedAt]).toEqual(['lost', 'Giá cao', 'hẹn quý sau', '2026-12-08T01:00:00Z'])
    expect(lead({ sales_stage: 'negotiating' }).stage).toBe('negotiating')
    const counts = countLeads([lead({ id: 'q', sales_stage: 'quoted' }), lead({ id: 'n', sales_stage: 'negotiating' })])
    expect([counts.quoted, counts.negotiating]).toEqual([1, 1])
  })

  it('sums value per stage; open = before won/lost', () => {
    const leads = [
      lead({ id: 'a', sales_stage: 'quoted' }),
      lead({ id: 'b', sales_stage: 'negotiating' }),
      lead({ id: 'c', sales_stage: 'won' }),
      lead({ id: 'd', sales_stage: 'lost', lost_reason: 'Giá cao' }),
      lead({ id: 'e', sales_stage: 'quoted', status: 'SPAM' }),
    ]
    const s = pipelineSummary(leads, { a: 10_000_000, b: 5_000_000, c: 40_000_000, d: 7_000_000, e: 99 })
    expect(s.openValue).toBe(15_000_000)
    expect(s.wonValue).toBe(40_000_000)
    expect(s.rows.find((r) => r.stage === 'quoted')).toEqual({ stage: 'quoted', count: 1, value: 10_000_000 })
    expect(lostReasonBreakdown(leads)).toEqual([{ reason: 'Giá cao', count: 1 }])
  })

  it('parses and formats VND', () => {
    expect(parseVnd('45.000.000')).toBe(45_000_000)
    expect(parseVnd('12,5 triệu')).toBe(12_500_000)
    expect(parseVnd('3tr')).toBe(3_000_000)
    expect(parseVnd('')).toBeNull()
    expect(Number.isNaN(parseVnd('abc'))).toBe(true)
    expect(formatVnd(45_000_000)).toMatch(/^45.000.000 ₫$/)
  })

  it('CSV: reason column always, value column only when values are passed', () => {
    const l = lead({ sales_stage: 'lost', lost_reason: 'Bên khác giá tốt hơn' })
    const without = leadsToCsv([l])
    expect(without).toContain('Khách không mua')
    expect(without).toContain('Bên khác giá tốt hơn')
    expect(without).not.toContain('Giá trị dự kiến')
    const withValue = leadsToCsv([l], {}, { values: { a1: 30_000_000 } })
    expect(withValue).toContain('Giá trị dự kiến (VND)')
    expect(withValue).toContain('"30000000"')
  })
})
