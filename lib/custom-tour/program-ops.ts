import { stableStringify } from '@/lib/cms/page-draft'
import type { SampleProgram } from '@/lib/custom-tour/sample-programs-content'
import { slugify } from '@/lib/group-tours/slugify'

/**
 * List operations behind Admin → Tour đoàn thiết kế riêng. Pure: each takes
 * the stored list and returns a new one, so one save touches one programme
 * and never rolls back what a colleague changed in another.
 */

/** Addresses used by the Admin screen itself. */
const RESERVED_SLUGS = new Set(['new'])

export const programFingerprint = (p: SampleProgram) => stableStringify(p)

export function uniqueSlug(title: string, programs: Pick<SampleProgram, 'slug'>[]): string {
  const taken = new Set([...programs.map((p) => p.slug), ...RESERVED_SLUGS])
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

/** A copy starts hidden and unpinned: it goes live only when someone turns it on. */
export function copyOfProgram(source: SampleProgram): SampleProgram {
  return { ...structuredClone(source), slug: '', title: `${source.title} (bản sao)`.slice(0, 120), show: false, featured: false }
}

export type ProgramOpResult = { ok: true; programs: SampleProgram[] } | { ok: false; message: string }

const MISSING = 'Chương trình này không còn trong danh sách. Tải lại trang giúp nhé.'

/** `openedAs`: fingerprint of the programme when the form was opened; a mismatch means someone else saved it since. */
export function replaceProgram(programs: SampleProgram[], slug: string, next: SampleProgram, openedAs: string): ProgramOpResult {
  const current = programs.find((p) => p.slug === slug)
  if (!current) return { ok: false, message: MISSING }
  if (programFingerprint(current) !== openedAs) {
    return { ok: false, message: 'Người khác vừa sửa chương trình này. Tải lại trang để lấy bản mới rồi sửa tiếp.' }
  }
  return { ok: true, programs: programs.map((p) => (p.slug === slug ? { ...next, slug } : p)) }
}

export function toggleProgram(programs: SampleProgram[], slug: string, field: 'show' | 'featured', value: boolean): ProgramOpResult {
  if (!programs.some((p) => p.slug === slug)) return { ok: false, message: MISSING }
  return { ok: true, programs: programs.map((p) => (p.slug === slug ? { ...p, [field]: value } : p)) }
}

export function moveProgram(programs: SampleProgram[], slug: string, step: -1 | 1): ProgramOpResult {
  const from = programs.findIndex((p) => p.slug === slug)
  if (from < 0) return { ok: false, message: MISSING }
  const to = from + step
  if (to < 0 || to >= programs.length) return { ok: true, programs }
  const next = [...programs]
  ;[next[from], next[to]] = [next[to], next[from]]
  return { ok: true, programs: next }
}

export function removeProgram(programs: SampleProgram[], slug: string): ProgramOpResult {
  if (!programs.some((p) => p.slug === slug)) return { ok: false, message: MISSING }
  if (programs.length === 1) return { ok: false, message: 'Cần giữ ít nhất một chương trình. Có thể ẩn thay vì xóa.' }
  return { ok: true, programs: programs.filter((p) => p.slug !== slug) }
}

export type LiveState = 'live' | 'hidden' | 'pending'

/** What visitors see now, next to what is stored in Admin. */
export function liveState(program: SampleProgram, live: SampleProgram | undefined): LiveState {
  if (!live || programFingerprint(live) !== programFingerprint(program)) return 'pending'
  return program.show ? 'live' : 'hidden'
}

/** True when Admin holds changes (edit, order, delete) that visitors do not see yet. */
export const hasPendingChanges = (stored: SampleProgram[], live: SampleProgram[]) => stableStringify(stored) !== stableStringify(live)
