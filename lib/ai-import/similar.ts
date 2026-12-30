import { normalizeForSearch } from '@/lib/ai-import/text'

/**
 * Suppliers send one programme as several files that differ only by the
 * departure date (Besttour: 93–96% the same lines; different programmes: 75%
 * and less; the same route on other days: 74–89%). Compared before Claude is
 * called, so it costs nothing. Pure, tested.
 */
export const SIMILAR_FROM = 0.85
/** Shorter lines ("Ngày 1", "Ăn sáng") stand in every programme. */
const MIN_LINE = 16
const MIN_LINES = 8

export const linesOf = (text: string) => new Set(text.split('\n').map(normalizeForSearch).filter((l) => l.length >= MIN_LINE))

/** Share of the lines both files have, 0 to 1. Too little text = 0, never a guess. */
export function similarity(a: Set<string>, b: Set<string>): number {
  if (a.size < MIN_LINES || b.size < MIN_LINES) return 0
  let shared = 0
  for (const line of a) if (b.has(line)) shared += 1
  return (2 * shared) / (a.size + b.size)
}

export function mostSimilar<T extends { text: string }>(text: string, others: T[], from = SIMILAR_FROM): { item: T; score: number } | null {
  const mine = linesOf(text)
  let best: { item: T; score: number } | null = null
  for (const item of others) {
    const score = similarity(mine, linesOf(item.text))
    if (score >= from && (!best || score > best.score)) best = { item, score }
  }
  return best
}
