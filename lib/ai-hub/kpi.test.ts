import { describe, expect, it } from 'vitest'
import type { WorkerInput, WorkerReport, WorkerRun } from '@/lib/ai-hub/control-room'
import { kpiTable, minutesBetween, waitText } from '@/lib/ai-hub/kpi'
import { aiWorker } from '@/lib/ai-hub/registry'

const now = new Date('2026-12-27T05:00:00Z')
const run = (over: Partial<WorkerRun> = {}): WorkerRun => ({ id: 'r', product: null, state: 'published', auto: false, createdAt: '2026-12-26T05:00:00Z', finishedAt: '2026-12-26T05:01:00Z', costUsd: 0.1, title: '', log: '', href: '', ...over })
const input = (runs: WorkerRun[], report: Partial<WorkerReport> = {}): WorkerInput => ({ worker: aiWorker('ai-marketing'), report: { runs, autoRun: true, ...report }, spend: { spentUsd: 0, capUsd: 1 } })
const row = (runs: WorkerRun[], report?: Partial<WorkerReport>) => kpiTable([input(runs, report)], now).rows[0]
const many = (n: number, over: Partial<WorkerRun>) => Array.from({ length: n }, () => run(over))

describe('AI Hub KPI table', () => {
  it('counts used results over decided ones; an empty run costs money but is no result', () => {
    const r = row([...many(4, {}), run({ state: 'closed' }), run({ state: 'waiting' }), run({ state: 'closed', outcome: 'none' }), run({ state: 'failed' }), run({ state: 'running' })])
    expect(r).toMatchObject({ runs: 9, used: 4, decided: 5, usedPercent: 80, failed: 1, waiting: 1 })
    expect(r.costUsd).toBeCloseTo(0.9)
    expect(r.costPerResult).toBeCloseTo(0.9 / 6)
  })

  it('keeps counting news that was published and later taken down', () => {
    expect(row([run({ state: 'closed', outcome: 'used' })])).toMatchObject({ used: 1, decided: 1 })
  })

  it('gives no percentage on a handful of results and no price without any', () => {
    expect(row([run()])).toMatchObject({ used: 1, decided: 1, usedPercent: null })
    expect(row([run({ state: 'failed' })])).toMatchObject({ decided: 0, costPerResult: null, waited: '' })
  })

  it('leaves older runs out, but still shows old work that waits', () => {
    const old = '2026-11-20T05:00:00Z'
    expect(row([run({ createdAt: old }), run({ createdAt: old, finishedAt: '2026-12-25T01:00:00Z', state: 'waiting' })])).toMatchObject({ runs: 0, costUsd: 0, waiting: 1, oldestWait: '2 ngày 4 giờ' })
  })

  it('takes the median wait and skips runs without one', () => {
    expect(row([run({ waitedMin: 10 }), run({ waitedMin: 5000 }), run({ waitedMin: 30 }), run()], { waitedFor: 'chờ duyệt' })).toMatchObject({ waited: '30 phút', waitedFor: 'chờ duyệt' })
    expect(row([run({ waitedMin: 10 }), run({ waitedMin: 20 })]).waited).toBe('15 phút')
  })

  it('says so when the reader stopped inside the period', () => {
    expect(row(many(3, {}), { readLimit: 3 }).cutAt).toBe(3)
    expect(row([...many(2, {}), run({ createdAt: '2026-10-01T00:00:00Z' })], { readLimit: 3 }).cutAt).toBeNull()
  })

  it('leaves out an AI the person may not see, and adds up the rest', () => {
    const table = kpiTable([input([run(), run({ state: 'failed' })]), input([run()]), { ...input([]), report: null }], now)
    expect(table.rows).toHaveLength(2)
    expect(table.total).toMatchObject({ runs: 3, failed: 1, waiting: 0 })
    expect(table.total.costUsd).toBeCloseTo(0.3)
  })

  it('reads durations', () => {
    expect([0.4, 45, 228, 1439.8, 1440, 2900].map(waitText)).toEqual(['dưới 1 phút', '45 phút', '3 giờ 48 phút', '1 ngày', '1 ngày', '2 ngày'])
    expect(minutesBetween('2026-12-26T05:00:00Z', '2026-12-26T05:30:00Z')).toBe(30)
    expect(minutesBetween('2026-12-26T05:30:00Z', '2026-12-26T05:00:00Z')).toBeNull()
    expect(minutesBetween('', null)).toBeNull()
  })
})
