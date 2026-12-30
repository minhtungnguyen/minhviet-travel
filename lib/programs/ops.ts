import { stableStringify } from '@/lib/cms/page-draft'
import { slugify } from '@/lib/group-tours/slugify'

/** Pure helpers shared by the Admin screens that keep one row per programme (Tour thiết kế riêng, Tour học sinh). */

/** Addresses used by the Admin screen itself. */
const RESERVED_SLUGS = new Set(['new'])

export function uniqueSlug(title: string, slugs: Iterable<string>): string {
  const taken = new Set([...slugs, ...RESERVED_SLUGS])
  const base = slugify(title) || 'chuong-trinh'
  if (!taken.has(base)) return base
  let n = 2
  while (taken.has(`${base}-${n}`)) n++
  return `${base}-${n}`
}

export type LiveState = 'live' | 'changed' | 'hidden' | 'draft'

/** What visitors see now, next to what is stored in Admin. */
export function liveState<P>(p: { onWeb: boolean; draft: P; live: P | null }): LiveState {
  if (!p.live) return 'draft'
  if (!p.onWeb) return 'hidden'
  return stableStringify(p.live) === stableStringify(p.draft) ? 'live' : 'changed'
}

/**
 * New positions after moving one row up or down; only the rows that change.
 * Rows with a `group` trade places with the nearest row of the same group.
 */
export function movePositions(rows: { id: string; position: number; group?: string }[], id: string, step: -1 | 1): { id: string; position: number }[] {
  const from = rows.findIndex((r) => r.id === id)
  if (from < 0) return []
  let to = from + step
  while (rows[to] && rows[to].group !== rows[from].group) to += step
  if (!rows[to]) return []
  const order = rows.map((r) => r.id)
  ;[order[from], order[to]] = [order[to], order[from]]
  const before = new Map(rows.map((r) => [r.id, r.position]))
  return order.map((rowId, i) => ({ id: rowId, position: i + 1 })).filter((r) => before.get(r.id) !== r.position)
}

/** Programmes whose address is not in the table yet (`slugs` includes the trash). */
export function missingPrograms<P extends { slug: string }>(builtIn: P[], slugs: Iterable<string>): P[] {
  const taken = new Set(slugs)
  return builtIn.filter((p) => !taken.has(p.slug))
}
