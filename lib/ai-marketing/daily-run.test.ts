import { beforeEach, describe, expect, it, vi } from 'vitest'

type Row = Record<string, unknown>
const h = vi.hoisted(() => ({ topics: [] as Record<string, unknown>[], jobs: [] as Record<string, unknown>[], outcome: {} as Record<string, string>, spentPerRun: 0, notified: [] as unknown[], stopped: null as string | null }))

vi.mock('server-only', () => ({}))
vi.mock('@/modules/audit/application/audit.service', () => ({ recordAuditLog: async () => undefined }))
vi.mock('@/lib/cms/page-content', () => ({ getCmsPageContent: async () => ({ run: { autoRun: true, draftsPerDay: 3 }, writing: {}, settings: { useForAiDrafts: false }, photos: [] }) }))
vi.mock('@/lib/site-info/get-site-info', () => ({ getSiteInfo: async () => ({}) }))
vi.mock('@/lib/ai-hub/switches', () => ({ aiStoppedReason: async () => h.stopped }))
vi.mock('@/lib/ai-hub/ops-alert', () => ({ notifyAiFailures: async (...a: unknown[]) => void h.notified.push(a) }))
vi.mock('@/lib/ai-marketing/telegram/approval', () => ({ sendDraft: async () => 0 }))
vi.mock('@/lib/ai-marketing/claude', () => ({
  aiMarketingBudgetUsd: () => 30,
  runSpend: () => null,
  // Only the planning is under test: every topic either has no news or breaks.
  writeNewsDraft: async ({ topic }: { topic: { title: string } }) => {
    if (h.outcome[topic.title] === 'fail') throw new Error('Claude down')
    return { draft: { status: 'no_news', reason: 'hết tin' }, model: 'm', usage: {}, searchCount: 1, costUsd: h.spentPerRun }
  },
}))
vi.mock('@/shared/supabase/admin-client', () => ({
  getAdminSupabaseClient: () => ({
    from: (table: string) => {
      const rows = table === 'ai_marketing_jobs' ? h.jobs : table === 'ai_marketing_topics' ? h.topics : []
      const tests: ((r: Row) => boolean)[] = []
      let patch: Row | null = null
      let added: Row[] | null = null
      const run = () => {
        if (added) return added
        const hit = rows.filter((r) => tests.every((t) => t(r)))
        if (patch) hit.forEach((r) => Object.assign(r, patch))
        return hit
      }
      const q: Record<string, unknown> = {}
      for (const m of ['select', 'gte', 'limit', 'lt']) q[m] = () => q
      q.eq = (k: string, v: unknown) => (tests.push((r) => r[k] === v), q)
      q.update = (p: Row) => ((patch = p), q)
      q.insert = (list: Row[]) => {
        added = list.map((r) => ({ id: `j${h.jobs.length + list.indexOf(r)}`, article_id: null, cost_usd: 0, created_at: new Date().toISOString(), ...r }))
        h.jobs.push(...added)
        return q
      }
      q.maybeSingle = async () => ({ data: run()[0] ?? null, error: null })
      q.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: run(), error: null }).then(ok)
      return q
    },
  }),
}))

import { planDailyRun, runDailyJobs } from '@/lib/ai-marketing/jobs'

const morning = async () => runDailyJobs('w', (await planDailyRun('w')).jobIds)

beforeEach(() => {
  h.jobs = []
  h.outcome = {}
  h.notified = []
  h.spentPerRun = 0
  h.stopped = null
  h.topics = Array.from({ length: 11 }, (_, i) => ({ id: `t${i}`, website_id: 'w', title: `T${i}`, product_area: 'visa', posts_per_week: 1, news_max_age_days: 10, channels: ['web'], is_active: true, sort_order: i }))
})

describe('morning run with topics that have no news', () => {
  it('moves on to other topics, never the same one twice, and stops after six', async () => {
    await morning()
    expect(h.jobs.map((j) => j.topic_id)).toEqual(['t0', 't1', 't2', 't3', 't4', 't5'])
    expect((await planDailyRun('w')).jobIds).toEqual([])
  })

  it('stops as soon as the monthly budget is used', async () => {
    h.spentPerRun = 10
    await morning()
    expect(h.jobs).toHaveLength(3)
  })

  it('a technical failure is reported, not replaced', async () => {
    h.outcome = { T0: 'fail', T1: 'fail', T2: 'fail' }
    await morning()
    expect(h.jobs).toHaveLength(3)
    expect(h.notified).toHaveLength(1)
    expect((h.notified[0] as unknown[])[2]).toBe(3)
  })
})
