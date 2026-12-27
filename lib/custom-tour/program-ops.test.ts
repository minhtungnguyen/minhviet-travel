import { describe, expect, it } from 'vitest'
import { buildDraftSections } from '@/lib/cms/page-draft'
import { applyContentOverrides } from '@/lib/cms/page-overrides'
import { CMS_PAGES } from '@/lib/cms/page-registry'
import {
  blankProgram, copyOfProgram, hasPendingChanges, liveState, moveProgram, programFingerprint, removeProgram, replaceProgram, toggleProgram, uniqueSlug,
} from '@/lib/custom-tour/program-ops'
import { programSchema, sampleProgramsContentSchema, type SampleProgram } from '@/lib/custom-tour/sample-programs-content'
import { sampleProgramsContentSeed as seed } from '@/lib/custom-tour/sample-programs-seed'

const programs = sampleProgramsContentSchema.parse(seed).programs
const [a, b] = programs
const done = (r: ReturnType<typeof moveProgram>): SampleProgram[] => {
  if (!r.ok) throw new Error(r.message)
  return r.programs
}

describe('Admin → Tour đoàn thiết kế riêng', () => {
  it('saves one programme, keeps its address and every other programme', () => {
    const next = done(replaceProgram(programs, a.slug, { ...a, title: 'Tên mới', slug: 'dia-chi-khac' }, programFingerprint(a)))
    expect(next[0]).toMatchObject({ slug: a.slug, title: 'Tên mới' })
    expect(next.slice(1)).toEqual(programs.slice(1))
  })

  it('refuses to overwrite a programme a colleague saved meanwhile', () => {
    const changed = done(toggleProgram(programs, a.slug, 'show', !a.show))
    expect(replaceProgram(changed, a.slug, { ...a, title: 'Bản cũ' }, programFingerprint(a)).ok).toBe(false)
    expect(replaceProgram(changed, b.slug, { ...b, title: 'Vẫn sửa được' }, programFingerprint(b)).ok).toBe(true)
  })

  it('moves within bounds and reports missing programmes', () => {
    expect(done(moveProgram(programs, a.slug, 1)).slice(0, 2).map((p) => p.slug)).toEqual([b.slug, a.slug])
    expect(done(moveProgram(programs, a.slug, -1))).toEqual(programs)
    expect(moveProgram(programs, 'khong-co', 1).ok).toBe(false)
  })

  it('a copy starts hidden with its own address, and "new" is never an address', () => {
    const copy = copyOfProgram(a)
    expect(copy).toMatchObject({ show: false, featured: false })
    expect(uniqueSlug(a.title, [{ slug: uniqueSlug(a.title, []) }])).toMatch(/-2$/)
    expect(uniqueSlug('New', [])).toBe('new-2')
    expect(programSchema.safeParse({ ...copy, slug: uniqueSlug(copy.title, programs) }).success).toBe(true)
  })

  it('a blank programme cannot be saved until it is filled in', () => {
    expect(programSchema.safeParse({ ...blankProgram(), slug: 'x' }).success).toBe(false)
  })

  it('keeps the last programme', () => {
    expect(done(removeProgram(programs, a.slug))).toHaveLength(programs.length - 1)
    expect(removeProgram([a], a.slug).ok).toBe(false)
  })

  it('shows what is not on the web yet', () => {
    expect(liveState(a, a)).toBe('live')
    expect(liveState({ ...a, title: 'Khác' }, a)).toBe('pending')
    expect(liveState(a, undefined)).toBe('pending')
    expect(hasPendingChanges(programs, programs)).toBe(false)
    expect(hasPendingChanges(done(moveProgram(programs, a.slug, 1)), programs)).toBe(true)
  })

  it('the edited list survives the CMS store and comes back whole', () => {
    const edited = done(removeProgram(programs, a.slug))
    const def = CMS_PAGES['chuong-trinh-mau']
    const base = sampleProgramsContentSchema.parse(seed)
    const built = buildDraftSections(def.schema, base, { ...base, programs: edited })
    if (!built.ok) throw new Error('invalid')
    expect(built.changedKeys).toEqual(['programs'])
    const { content, rejected } = applyContentOverrides(def.schema, base, JSON.parse(JSON.stringify(built.sections)))
    expect(rejected).toEqual([])
    expect(content.programs).toEqual(edited)
  })
})

describe('ảnh bìa chương trình mẫu', () => {
  it('no two programmes share a cover', () => {
    const covers = programs.map((p) => p.image.src).filter(Boolean)
    expect(new Set(covers).size).toBe(covers.length)
  })
})
