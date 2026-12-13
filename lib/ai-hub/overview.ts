import type { AiImportJob, AiJobStatus } from '@/lib/ai-import/job-model'

/**
 * AI Hub overview numbers, computed from rows the signed-in person may
 * already read (RLS on ai_import_jobs). Pure and client-safe so it can be
 * unit-tested; no new table or migration (owner decision 13/12/2026, step S1).
 */

export type MonthCost = { month: string; label: string; costUsd: number; jobs: number }

export type AiHubOverview = {
  byStatus: Record<AiJobStatus, number>
  /** Waiting for a reviewer (status ready). */
  waitingReview: number
  /** Last `months` calendar months in Việt Nam time, oldest first, including empty ones. */
  months: MonthCost[]
  inputTokens: number
  outputTokens: number
}

/** YYYY-MM of an ISO instant in Việt Nam (UTC+7). */
export function vietnamMonthKey(iso: string): string {
  const t = Date.parse(iso)
  if (Number.isNaN(t)) return ''
  return new Date(t + 7 * 3600_000).toISOString().slice(0, 7)
}

function lastMonthKeys(now: Date, count: number): string[] {
  const vn = new Date(now.getTime() + 7 * 3600_000)
  const keys: string[] = []
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth() - i, 1))
    keys.push(d.toISOString().slice(0, 7))
  }
  return keys
}

export function monthLabel(key: string): string {
  const [y, m] = key.split('-')
  return `Tháng ${Number(m)}/${y}`
}

export function summarizeAiJobs(jobs: Pick<AiImportJob, 'status' | 'createdAt' | 'costUsd' | 'inputTokens' | 'outputTokens'>[], now = new Date(), months = 6): AiHubOverview {
  const byStatus: Record<AiJobStatus, number> = { queued: 0, processing: 0, ready: 0, failed: 0, imported: 0, rejected: 0 }
  const keys = lastMonthKeys(now, months)
  const perMonth = new Map(keys.map((k) => [k, { costUsd: 0, jobs: 0 }]))
  let inputTokens = 0
  let outputTokens = 0
  for (const job of jobs) {
    byStatus[job.status] = (byStatus[job.status] ?? 0) + 1
    const slot = perMonth.get(vietnamMonthKey(job.createdAt))
    if (slot) {
      slot.costUsd += job.costUsd || 0
      slot.jobs += 1
      inputTokens += job.inputTokens || 0
      outputTokens += job.outputTokens || 0
    }
  }
  return {
    byStatus,
    waitingReview: byStatus.ready,
    months: keys.map((k) => ({ month: k, label: monthLabel(k), costUsd: Math.round((perMonth.get(k)!.costUsd + Number.EPSILON) * 10_000) / 10_000, jobs: perMonth.get(k)!.jobs })),
    inputTokens,
    outputTokens,
  }
}
