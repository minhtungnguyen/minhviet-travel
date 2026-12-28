import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AiImportError } from '@/lib/ai-import/ai-error'

type Row = Record<string, unknown>
const h = vi.hoisted(() => ({
  permissions: new Set<string>(),
  tables: {} as Record<string, Record<string, unknown>[]>,
  duplicates: [] as unknown[],
  ask: vi.fn(),
  runs: [] as unknown[],
  audits: [] as string[],
}))

/** Just enough of the Supabase query builder for these actions. */
function db() {
  return {
    from(table: string) {
      const rows = (h.tables[table] ??= [])
      const tests: ((r: Row) => boolean)[] = []
      let run = (): Row[] => rows.filter((r) => tests.every((t) => t(r)))
      const q = {
        select: () => q,
        order: () => q,
        limit: () => q,
        eq: (k: string, v: unknown) => (tests.push((r) => r[k] === v), q),
        in: (k: string, v: unknown[]) => (tests.push((r) => v.includes(r[k])), q),
        is: (k: string, v: unknown) => (tests.push((r) => (r[k] ?? null) === v), q),
        or: () => (tests.push((r) => !r.phone), q),
        update: (patch: Row) => {
          run = () => rows.filter((r) => tests.every((t) => t(r))).map((r) => Object.assign(r, patch))
          return q
        },
        insert: (row: Row) => {
          run = () => {
            const made = { id: `new-${table}`, ...row }
            rows.push(made)
            return [made]
          }
          return q
        },
        maybeSingle: async () => ({ data: run()[0] ?? null, error: null }),
        single: async () => ({ data: run()[0] ?? null, error: null }),
        then: (ok: (v: unknown) => unknown) => Promise.resolve({ data: run(), error: null }).then(ok),
      }
      return q
    },
  }
}

vi.mock('server-only', () => ({}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('@/shared/auth/session', () => ({ resolveActor: async () => ({ userId: 'me', organizationId: 'org' }), hasPermission: (_: unknown, p: string) => h.permissions.has(p) }))
vi.mock('@/shared/supabase/admin-client', () => ({ getAdminSupabaseClient: () => db() }))
vi.mock('@/modules/audit/application/audit.service', () => ({ recordAuditLog: async (a: { action: string }) => h.audits.push(a.action) }))
vi.mock('@/lib/cms/page-content', () => ({ cmsWebsiteId: () => 'w' }))
vi.mock('@/lib/leads/lead-assignment-notify', () => ({ notifyLeadAssigned: vi.fn() }))
vi.mock('@/lib/ai-hub/ask-claude', () => ({ askClaudeJson: h.ask, failedSpend: () => null }))
vi.mock('@/lib/ai-hub/run-log', () => ({ assertBudget: async () => {}, startRun: async () => 'run', updateRun: async (_: string, patch: unknown) => h.runs.push(patch) }))
vi.mock('@/app/admin/leads/load', () => ({ leadClient: async () => db(), findLeadDuplicates: async () => h.duplicates, loadPipelineConfig: vi.fn() }))

import { createManualLeadAction } from '@/app/admin/leads/actions'
import { addChatToLeadAction, addLeadPhoneAction, readChatAction } from '@/app/admin/leads/chat-actions'

const ID = '11111111-1111-4111-8111-111111111111'
const lead = (over: Row = {}): Row => ({ id: ID, website_id: 'w', organization_id: 'org', full_name: 'Khách Mẫu', phone: '', contact_id: null, account_id: null, next_action: 'Xin số điện thoại của khách', ...over })
const contact = (over: Row = {}): Row => ({ id: 'c1', website_id: 'w', account_id: null, merged_into_id: null, phone: '0900000123', phone_normalized: '0900000123', ...over })
const manual = { fullName: 'Khách Mẫu', phone: '', email: '', organization: '', intent: 'individual' as const, channel: 'zalo' as const, service: 'group_tour', need: 'Sapa, 4 người', message: 'Em ơi', messagedOn: '2026-12-27' }

beforeEach(() => {
  h.permissions = new Set(['forms.submission.read', 'sales_assistant.run'])
  h.tables = { forms: [{ id: 'f', website_id: 'w', key: 'manual-entry' }], user_profiles: [{ id: 'me', display_name: 'Lan' }] }
  h.duplicates = []
  h.runs = []
  h.audits = []
  h.ask.mockReset()
})

describe('readChatAction', () => {
  const input = { chat: 'Chị Hoa, 0900000123, đi Sapa thứ 7 này', customerName: 'Hoa', messagedOn: '2026-12-27' }

  it('never gives the AI the phone or the name', async () => {
    h.ask.mockResolvedValue({ answer: { service: 'group_tour' }, spend: null })
    expect(await readChatAction(input)).toMatchObject({ ok: true, phones: ['0900000123'], read: { service: 'group_tour' }, notice: '' })
    const sent = JSON.stringify(h.ask.mock.calls[0])
    expect(sent).toContain('Sapa thứ 7 này')
    expect(sent).not.toMatch(/0900000123|Hoa/)
    expect(h.runs).toMatchObject([{ state: 'closed' }])
  })

  it('still finds the phone when the AI is stopped, and says why', async () => {
    h.ask.mockRejectedValue(new AiImportError('config', 'switched_off', 'Trợ lý bán hàng đang tắt.'))
    const r = await readChatAction(input)
    expect(r).toMatchObject({ ok: true, phones: ['0900000123'], read: null })
    expect(r.ok && r.notice).toContain('Trợ lý bán hàng đang tắt')
  })

  it('does not call the AI for someone without that permission', async () => {
    h.permissions.delete('sales_assistant.run')
    expect(await readChatAction(input)).toMatchObject({ ok: true, phones: ['0900000123'], read: null })
    expect(h.ask).not.toHaveBeenCalled()
    h.permissions.clear()
    expect(await readChatAction(input)).toMatchObject({ ok: false })
  })
})

describe('createManualLeadAction', () => {
  it('creates a lead without a phone', async () => {
    expect(await createManualLeadAction({ ...manual, nextAction: 'Xin số điện thoại của khách', nextActionDueIso: '2026-12-28T01:30:00Z' })).toMatchObject({ ok: true })
    expect(h.tables.form_submissions[0]).toMatchObject({ phone: '', next_action: 'Xin số điện thoại của khách', next_action_due_at: '2026-12-28T01:30:00.000Z', payload: { serviceInterestLabel: 'Tour ghép: Sapa, 4 người', message: 'Em ơi', messagedOn: '2026-12-27' } })
  })

  it('refuses half a phone number and a next step without a deadline', async () => {
    expect(await createManualLeadAction({ ...manual, phone: '0900' })).toMatchObject({ ok: false })
    expect(await createManualLeadAction({ ...manual, nextAction: 'Gọi', nextActionDueIso: null })).toMatchObject({ ok: false })
    expect(h.tables.form_submissions ?? []).toHaveLength(0)
  })
})

describe('mã bài', () => {
  const post = { website_id: 'w', post_code: 'HQ47', content_title: 'Hàn Quốc 5N4Đ', channel: 'facebook', utm_campaign: 'tour-ghep-han-quoc' }
  beforeEach(() => {
    h.tables.share_kit_posts = [post]
  })

  it('finds the post in the pasted chat, only when the code is real', async () => {
    h.permissions.delete('sales_assistant.run')
    const chat = { customerName: '', messagedOn: '2026-12-27' }
    expect(await readChatAction({ ...chat, chat: 'Bay VN72, mã hq47 ạ' })).toMatchObject({ post: { code: 'HQ47', title: 'Hàn Quốc 5N4Đ' } })
    expect(await readChatAction({ ...chat, chat: 'mã AB23' })).toMatchObject({ ok: true, post: null })
  })

  it('saves the post on a new lead, also when nobody pressed "Đọc đoạn chat"', async () => {
    await createManualLeadAction({ ...manual, message: 'Cho mình lịch trình mã HQ47' })
    expect(h.tables.form_submissions[0]).toMatchObject({ utm_source: 'facebook', utm_medium: 'social', utm_campaign: 'tour-ghep-han-quoc', utm_content: 'HQ47', payload: { sharePost: 'HQ47 · Hàn Quốc 5N4Đ' } })
  })

  it('respects a field staff emptied, and refuses a code that does not exist', async () => {
    await createManualLeadAction({ ...manual, message: 'mã HQ47', postCode: '' })
    expect(h.tables.form_submissions[0]).not.toHaveProperty('utm_campaign')
    expect(await createManualLeadAction({ ...manual, postCode: 'AB23' })).toMatchObject({ ok: false, message: expect.stringContaining('AB23') })
    expect(h.tables.form_submissions).toHaveLength(1)
  })

  it('notes the post in the history of a customer we already have, without changing their first source', async () => {
    h.tables.form_submissions = [lead({ utm_source: 'google.com' })]
    await addChatToLeadAction(ID, { channel: 'zalo', messagedOn: '2026-12-27', service: 'Tour ghép', chat: 'mã HQ47', nextAction: '', nextActionDueIso: null })
    expect(h.tables.lead_interactions[0].body).toContain('Từ bài HQ47 (Hàn Quốc 5N4Đ)')
    expect(h.tables.form_submissions[0]).toMatchObject({ utm_source: 'google.com' })
    expect(h.tables.form_submissions[0]).not.toHaveProperty('utm_campaign')
  })
})

describe('addChatToLeadAction', () => {
  const input = { channel: 'facebook', messagedOn: '2026-12-27', service: 'Visa', chat: 'Em ơi', nextAction: 'Trả lời khách', nextActionDueIso: '2026-12-28T01:30:00Z' }

  it('writes to the history and keeps the next step already there', async () => {
    h.tables.form_submissions = [lead({ next_action: 'Gửi báo giá' })]
    expect((await addChatToLeadAction(ID, input)).message).toContain('Gửi báo giá')
    expect(h.tables.lead_interactions).toMatchObject([{ submission_id: ID, kind: 'note', body: 'Khách nhắn qua Facebook cá nhân ngày 27/12/2026. Visa\nEm ơi' }])
    expect(h.tables.form_submissions[0].next_action).toBe('Gửi báo giá')
  })

  it('sets the next step when there is none', async () => {
    h.tables.form_submissions = [lead({ next_action: null })]
    expect(await addChatToLeadAction(ID, input)).toMatchObject({ ok: true })
    expect(h.tables.form_submissions[0].next_action).toBe('Trả lời khách')
  })
})

describe('addLeadPhoneAction', () => {
  it('links the customer record that already has this phone', async () => {
    h.tables.form_submissions = [lead()]
    h.tables.crm_contacts = [contact({ account_id: 'a1' })]
    expect(await addLeadPhoneAction(ID, '0900 000 123')).toEqual({ ok: true, message: 'Đã lưu số.' })
    expect(h.tables.form_submissions[0]).toMatchObject({ phone: '0900 000 123', contact_id: 'c1', account_id: 'a1', next_action: 'Gọi lại cho khách' })
    expect(h.audits).toEqual(['lead.phone.add'])
  })

  it('makes a record when nobody has this phone', async () => {
    h.tables.form_submissions = [lead({ next_action: 'Gửi báo giá' })]
    await addLeadPhoneAction(ID, '0900000123')
    expect(h.tables.crm_contacts).toMatchObject([{ full_name: 'Khách Mẫu', phone: '0900000123', created_by: 'me' }])
    expect(h.tables.form_submissions[0]).toMatchObject({ contact_id: 'new-crm_contacts', next_action: 'Gửi báo giá' })
  })

  it('completes a record known by email, but never gives two records one phone', async () => {
    h.tables.form_submissions = [lead({ contact_id: 'mail' })]
    h.tables.crm_contacts = [contact({ id: 'mail', phone: null, phone_normalized: null })]
    await addLeadPhoneAction(ID, '0900000123')
    expect(h.tables.crm_contacts[0].phone).toBe('0900000123')

    h.tables.form_submissions = [lead({ contact_id: 'mail' })]
    h.tables.crm_contacts = [contact({ id: 'mail', phone: null, phone_normalized: null }), contact()]
    await addLeadPhoneAction(ID, '0900000123')
    expect(h.tables.crm_contacts[0].phone).toBeNull()
  })

  it('warns first when the phone is already here, and never overwrites a phone', async () => {
    h.tables.form_submissions = [lead()]
    h.duplicates = [{ id: 'old' }]
    expect(await addLeadPhoneAction(ID, '0900000123')).toMatchObject({ ok: false, duplicates: [{ id: 'old' }] })
    expect(h.tables.form_submissions[0].phone).toBe('')
    expect(await addLeadPhoneAction(ID, '0900000123', true)).toMatchObject({ ok: true })
    expect(await addLeadPhoneAction(ID, '0900000999', true)).toMatchObject({ ok: false })
    expect(h.tables.form_submissions[0].phone).toBe('0900000123')
  })
})
