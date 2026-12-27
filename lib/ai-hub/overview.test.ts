import { describe, expect, it } from 'vitest'
import { monthLabel, monthlyCosts, vietnamMonthKey } from '@/lib/ai-hub/overview'

const run = (createdAt: string, costUsd: number) => ({ createdAt, costUsd })

describe('AI Hub monthly cost', () => {
  it('uses Việt Nam time for the month', () => {
    // 30/11 18:00 UTC = 01/12 01:00 in Việt Nam
    expect(vietnamMonthKey('2026-11-30T18:00:00Z')).toBe('2026-12')
    expect(vietnamMonthKey('not a date')).toBe('')
    expect(monthLabel('2026-12')).toBe('Tháng 12/2026')
  })

  it('sums cost per month, keeps empty months and ignores older runs', () => {
    const months = monthlyCosts([run('2026-12-10T03:00:00Z', 0.12), run('2026-12-01T03:00:00Z', 0.3), run('2026-10-05T03:00:00Z', 0.05), run('2025-01-01T00:00:00Z', 9)], new Date('2026-12-13T10:00:00Z'), 3)
    expect(months.map((m) => m.month)).toEqual(['2026-10', '2026-11', '2026-12'])
    expect(months[0]).toMatchObject({ costUsd: 0.05, jobs: 1 })
    expect(months[1]).toMatchObject({ costUsd: 0, jobs: 0 })
    expect(months[2]).toMatchObject({ costUsd: 0.42, jobs: 2 })
  })

  it('crosses the year boundary', () => {
    expect(monthlyCosts([], new Date('2027-01-05T00:00:00Z'), 3).map((m) => m.month)).toEqual(['2026-11', '2026-12', '2027-01'])
  })
})
