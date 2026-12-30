import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

type Row = Record<string, unknown>
const h = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[] | null>, sent: [] as string[], stamped: [] as string[] }))

/** Rows are given already filtered; only updates are recorded. null = the table does not exist yet. */
const db = {
  from(table: string) {
    const rows = h.tables[table]
    let patch: Row | null = null
    const answer = () => (rows === null ? { data: null, error: { code: 'PGRST205', message: 'no table' } } : { data: rows ?? [], error: null })
    const q: Record<string, unknown> = {}
    for (const name of ['select', 'neq', 'not', 'is', 'lte', 'gt', 'in', 'order', 'limit']) q[name] = () => q
    q.update = (p: Row) => ((patch = p), q)
    q.eq = (k: string, v: unknown) => (patch && k === 'id' && h.stamped.push(`${table}:${v}:${Object.keys(patch)[0]}`), q)
    q.then = (ok: (v: unknown) => unknown) => Promise.resolve(answer()).then(ok)
    return q
  },
}

vi.mock('server-only', () => ({}))
vi.mock('@/shared/supabase/admin-client', () => ({ getAdminSupabaseClient: () => db }))
vi.mock('@/shared/env', () => ({ getLeadDatabaseEnv: () => ({ websiteId: 'w' }) }))
vi.mock('@/app/admin/leads/load', () => ({ leadClient: vi.fn() }))
vi.mock('@/lib/cms/page-content', () => ({ cmsWebsiteId: () => 'w' }))
vi.mock('@/modules/pipelines/infrastructure/pipeline-history', () => ({ readLatestStepActions: async () => new Map() }))
vi.mock('@/lib/telegram', async (original) => ({
  ...(await original<typeof import('@/lib/telegram')>()),
  getTelegramConfig: () => ({}),
  getOpsTelegramConfig: () => null,
  sendTelegramMessage: async (_: unknown, text: string) => void h.sent.push(text),
}))

import { GET } from '@/app/api/cron/nhac-viec-khach/route'

const call = async (query = '') => (await GET(new NextRequest(`https://x.test/api/cron/nhac-viec-khach${query}`, { headers: { authorization: 'Bearer s' } }))).json()
const inOneHour = () => new Date(Date.now() + 3600_000).toISOString()

beforeEach(() => {
  vi.stubEnv('CRON_SECRET', 's')
  vi.stubEnv('RESEND_API_KEY', '')
  vi.stubEnv('APP_URL', 'https://x.test')
  h.tables = { form_submissions: [], work_items: [], user_profiles: [] }
  h.sent = []
  h.stamped = []
})

describe('nhắc việc: Lời hứa & việc cần làm', () => {
  it('alerts once per due time and stamps the row in its own table', async () => {
    const due = inOneHour()
    h.tables.work_items = [
      { id: 'a', kind: 'promise', title: 'Gửi báo giá', due_at: due, assigned_to: null, reminded_for: null },
      { id: 'b', kind: 'task', title: 'Đã nhắc rồi', due_at: due, assigned_to: null, reminded_for: due },
    ]
    h.tables.form_submissions = [{ id: 'l', full_name: 'Khách Giả', payload: {}, next_action: 'Gọi lại', next_action_due_at: due, next_action_reminded_for: null, assigned_to: null }]
    expect(await call('?kieu=sap-han')).toMatchObject({ ok: true, soon: 2 })
    expect(h.sent.join('\n')).toContain('Gửi báo giá')
    expect(h.sent.join('\n')).toContain('https://x.test/admin/viec')
    expect(h.sent.join('\n')).not.toContain('Đã nhắc rồi')
    expect(h.stamped.sort()).toEqual(['form_submissions:l:next_action_reminded_for', 'work_items:a:reminded_for'])
  })

  it('still reminds about leads before migration 0082', async () => {
    h.tables.work_items = null
    h.tables.form_submissions = [{ id: 'l', full_name: 'Khách Giả', payload: {}, next_action: 'Gọi lại', next_action_due_at: '2026-01-01T00:00:00Z', assigned_to: null }]
    expect(await call()).toMatchObject({ ok: true, overdue: 1 })
    expect(h.sent[0]).toContain('Gọi lại')
    expect(h.sent[0]).not.toContain('/admin/viec')
  })
})
