import { duration, type WorkerInput, type WorkerRun } from '@/lib/ai-hub/control-room'

/**
 * Bảng KPI of AI Hub › Tổng quan: is each AI worth its cost? Pure rules on the
 * same WorkerRun rows as the rest of the control room, so a new AI in the
 * registry gets its line by itself. Client-safe, no database.
 */

export const KPI_DAYS = 30
/** Under this many decided results a percentage says more than the data does. */
const MIN_FOR_PERCENT = 5

export type KpiRow = {
  key: string
  name: string
  href: string
  runs: number
  costUsd: number
  failed: number
  /** Waiting for a person now, whatever the day it started. */
  waiting: number
  /** How long the oldest of them has waited; '' when none waits. */
  oldestWait: string
  /** Results a person used, out of the results already decided. */
  used: number
  decided: number
  usedPercent: number | null
  /** Median time and what it measures; '' = nothing measured yet. */
  waited: string
  waitedFor: string
  /** Cost of every run (also failed and empty ones) over the results produced. */
  costPerResult: number | null
  /** The reader stops at this many runs and the period holds more; null = complete. */
  cutAt: number | null
}

export type KpiTable = { days: number; rows: KpiRow[]; total: { runs: number; costUsd: number; failed: number; waiting: number } }

const median = (values: number[]): number | null => {
  if (!values.length) return null
  const v = [...values].sort((a, b) => a - b)
  const mid = Math.floor(v.length / 2)
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2
}

/** "45 phút", "3 giờ 48 phút", "2 ngày 4 giờ": whole hours are enough past one day. */
export function waitText(minutes: number): string {
  if (minutes < 1) return 'dưới 1 phút'
  if (Math.round(minutes) < 1440) return duration(minutes)
  const hours = Math.round(minutes / 60)
  const rest = hours % 24
  return `${Math.floor(hours / 24)} ngày${rest ? ` ${rest} giờ` : ''}`
}

/** Minutes between two instants; null when either is missing or they are out of order. */
export function minutesBetween(from: string | null | undefined, to: string | null | undefined): number | null {
  const ms = Date.parse(to ?? '') - Date.parse(from ?? '')
  return ms >= 0 ? ms / 60_000 : null
}

const isUsed = (r: WorkerRun) => r.state === 'published' || r.outcome === 'used'
const isUnused = (r: WorkerRun) => r.state === 'closed' && !r.outcome

/** One line per AI the person may see, in registry order. */
export function kpiTable(inputs: WorkerInput[], now = new Date(), days = KPI_DAYS): KpiTable {
  const from = now.getTime() - days * 86_400_000
  const rows = inputs.flatMap(({ worker: w, report }): KpiRow[] => {
    if (!report) return []
    const runs = report.runs.filter((r) => Date.parse(r.createdAt) >= from)
    const waiting = report.runs.filter((r) => r.state === 'waiting')
    const since = waiting.map((r) => Date.parse(r.finishedAt || r.createdAt)).filter((t) => !Number.isNaN(t))
    const used = runs.filter(isUsed).length
    const decided = used + runs.filter(isUnused).length
    const results = decided + runs.filter((r) => r.state === 'waiting').length
    const costUsd = runs.reduce((n, r) => n + (r.costUsd || 0), 0)
    const waited = median(runs.flatMap((r) => (r.waitedMin == null ? [] : [r.waitedMin])))
    return [
      {
        key: w.key,
        name: w.name,
        href: w.href,
        runs: runs.length,
        costUsd,
        failed: runs.filter((r) => r.state === 'failed').length,
        waiting: waiting.length,
        oldestWait: since.length ? waitText(Math.max(0, now.getTime() - Math.min(...since)) / 60_000) : '',
        used,
        decided,
        usedPercent: decided >= MIN_FOR_PERCENT ? Math.round((used / decided) * 100) : null,
        waited: waited === null ? '' : waitText(waited),
        waitedFor: report.waitedFor ?? '',
        costPerResult: results ? costUsd / results : null,
        cutAt: report.readLimit && report.runs.length >= report.readLimit && runs.length === report.runs.length ? report.readLimit : null,
      },
    ]
  })
  const sum = (pick: (r: KpiRow) => number) => rows.reduce((n, r) => n + pick(r), 0)
  return { days, rows, total: { runs: sum((r) => r.runs), costUsd: sum((r) => r.costUsd), failed: sum((r) => r.failed), waiting: sum((r) => r.waiting) } }
}
