import { stableStringify } from '@/lib/cms/page-draft'
import type { SampleProgram } from '@/lib/custom-tour/sample-programs-content'
import { slugify } from '@/lib/group-tours/slugify'

/** Pure helpers behind Admin → Tour đoàn thiết kế riêng. */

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

export function blankProgram(): SampleProgram {
  return {
    slug: '',
    show: false,
    featured: false,
    title: '',
    subtitle: '',
    route: '',
    duration: '',
    days: 2,
    region: 'Miền Bắc',
    audiences: ['Doanh nghiệp'],
    themes: [],
    departFrom: 'Hải Phòng',
    transport: '',
    stay: '',
    groupSize: '',
    summary: '',
    image: { src: '', alt: 'Ảnh chương trình' },
    gallery: [],
    highlights: [],
    itinerary: [{ title: 'Ngày 1: ', meals: '', steps: [{ time: '', text: '' }] }],
    options: [],
    includes: [],
    excludes: [],
    notes: [],
  }
}

/** A copy starts as an unpublished draft: it goes live only when someone publishes it. */
export function copyOfProgram(source: SampleProgram): SampleProgram {
  return { ...structuredClone(source), slug: '', title: `${source.title} (bản sao)`.slice(0, 120), show: false, featured: false }
}

export type LiveState = 'live' | 'changed' | 'hidden' | 'draft'

/** What visitors see now, next to what is stored in Admin. */
export function liveState(p: { onWeb: boolean; draft: SampleProgram; live: SampleProgram | null }): LiveState {
  if (!p.live) return 'draft'
  if (!p.onWeb) return 'hidden'
  return stableStringify(p.live) === stableStringify(p.draft) ? 'live' : 'changed'
}

/** New positions after moving one row up or down; only the rows that change. */
export function movePositions(rows: { id: string; position: number }[], id: string, step: -1 | 1): { id: string; position: number }[] {
  const from = rows.findIndex((r) => r.id === id)
  const to = from + step
  if (from < 0 || to < 0 || to >= rows.length) return []
  const order = rows.map((r) => r.id)
  ;[order[from], order[to]] = [order[to], order[from]]
  const before = new Map(rows.map((r) => [r.id, r.position]))
  return order.map((rowId, i) => ({ id: rowId, position: i + 1 })).filter((r) => before.get(r.id) !== r.position)
}

/** Built-in programmes whose address is not in the table yet (`slugs` includes the trash). */
export function missingBuiltIns(builtIn: SampleProgram[], slugs: Iterable<string>): SampleProgram[] {
  const taken = new Set(slugs)
  return builtIn.filter((p) => !taken.has(p.slug))
}
