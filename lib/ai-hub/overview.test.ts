import { describe, expect, it } from 'vitest'
import { monthLabel, summarizeAiJobs, vietnamMonthKey } from '@/lib/ai-hub/overview'
import { AI_CAPABILITIES } from '@/lib/ai-hub/capabilities'

const job = (status: 'ready' | 'imported' | 'failed', createdAt: string, costUsd: number) => ({ status, createdAt, costUsd, inputTokens: 100, outputTokens: 10 })

describe('AI Hub overview', () => {
  it('uses Việt Nam time for the month', () => {
    // 30/11 18:00 UTC = 01/12 01:00 in Việt Nam
    expect(vietnamMonthKey('2026-11-30T18:00:00Z')).toBe('2026-12')
    expect(vietnamMonthKey('not a date')).toBe('')
    expect(monthLabel('2026-12')).toBe('Tháng 12/2026')
  })

  it('counts statuses and sums cost per month, keeping empty months', () => {
    const now = new Date('2026-12-13T10:00:00Z')
    const o = summarizeAiJobs(
      [job('ready', '2026-12-10T03:00:00Z', 0.12), job('imported', '2026-12-01T03:00:00Z', 0.3), job('failed', '2026-10-05T03:00:00Z', 0.05), job('imported', '2025-01-01T00:00:00Z', 9)],
      now,
      3,
    )
    expect(o.waitingReview).toBe(1)
    expect(o.byStatus.imported).toBe(2)
    expect(o.months.map((m) => m.month)).toEqual(['2026-10', '2026-11', '2026-12'])
    expect(o.months[0]).toMatchObject({ costUsd: 0.05, jobs: 1 })
    expect(o.months[1]).toMatchObject({ costUsd: 0, jobs: 0 })
    expect(o.months[2]).toMatchObject({ costUsd: 0.42, jobs: 2 })
    // the 2025 job is outside the window
    expect(o.inputTokens).toBe(300)
  })

  it('crosses the year boundary', () => {
    const o = summarizeAiJobs([], new Date('2027-01-05T00:00:00Z'), 3)
    expect(o.months.map((m) => m.month)).toEqual(['2026-11', '2026-12', '2027-01'])
  })

  it('only live capabilities link somewhere', () => {
    for (const c of AI_CAPABILITIES) expect(Boolean(c.href)).toBe(c.status === 'live')
  })
})
