import type { CompareResult } from '@/lib/ai-import/group-tours/compare'

export type AccuracyRow = {
  jobId: string
  files: string
  draftName: string
  expectedName: string | null
  comparison: CompareResult | null
  red: number
  yellow: number
  costUsd: number
}

/** Totals for the accuracy page / report. */
export function summarizeAccuracy(rows: AccuracyRow[]) {
  const compared = rows.filter((r) => r.comparison)
  return {
    compared: compared.length,
    datesExpected: compared.reduce((s, r) => s + r.comparison!.dates.expected, 0),
    datesMatched: compared.reduce((s, r) => s + r.comparison!.dates.matched, 0),
    datesExtra: compared.reduce((s, r) => s + r.comparison!.dates.extra.length, 0),
    pricesCompared: compared.reduce((s, r) => s + r.comparison!.prices.compared, 0),
    pricesMatched: compared.reduce((s, r) => s + r.comparison!.prices.matched, 0),
    averageScore: compared.length ? compared.reduce((s, r) => s + r.comparison!.score, 0) / compared.length : 0,
    costUsd: rows.reduce((s, r) => s + r.costUsd, 0),
  }
}
