/** AI Hub: cost per calendar month in Việt Nam time. Pure and client-safe. */

export type MonthCost = { month: string; label: string; costUsd: number; jobs: number }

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

/** Last `months` months, oldest first, including empty ones. */
export function monthlyCosts(runs: { createdAt: string; costUsd: number }[], now = new Date(), months = 6): MonthCost[] {
  const perMonth = new Map(lastMonthKeys(now, months).map((k) => [k, { costUsd: 0, jobs: 0 }]))
  for (const run of runs) {
    const slot = perMonth.get(vietnamMonthKey(run.createdAt))
    if (!slot) continue
    slot.costUsd += run.costUsd || 0
    slot.jobs += 1
  }
  return [...perMonth].map(([month, v]) => ({ month, label: monthLabel(month), costUsd: Math.round((v.costUsd + Number.EPSILON) * 10_000) / 10_000, jobs: v.jobs }))
}
