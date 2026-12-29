import { describe, expect, it } from 'vitest'
import { blankProgram, copyOfProgram, liveState, movePositions, uniqueSlug } from '@/lib/custom-tour/program-ops'
import { programSchema, sampleProgramsContentSchema } from '@/lib/custom-tour/sample-programs-content'
import { sampleProgramsContentSeed as seed } from '@/lib/custom-tour/sample-programs-seed'

const programs = sampleProgramsContentSchema.parse(seed).programs
const [a] = programs

describe('Admin → Tour đoàn thiết kế riêng', () => {
  it('moves within bounds and only touches the rows that change', () => {
    const rows = [{ id: 'x', position: 1 }, { id: 'y', position: 2 }, { id: 'z', position: 3 }]
    expect(movePositions(rows, 'x', 1)).toEqual([{ id: 'y', position: 1 }, { id: 'x', position: 2 }])
    expect(movePositions(rows, 'x', -1)).toEqual([])
    expect(movePositions(rows, 'khong-co', 1)).toEqual([])
  })

  it('a copy starts unpublished with its own address, and "new" is never an address', () => {
    const copy = copyOfProgram(a)
    expect(copy).toMatchObject({ show: false, featured: false })
    expect(uniqueSlug(a.title, [uniqueSlug(a.title, [])])).toMatch(/-2$/)
    expect(uniqueSlug('New', [])).toBe('new-2')
    expect(programSchema.safeParse({ ...copy, slug: uniqueSlug(copy.title, programs.map((p) => p.slug)) }).success).toBe(true)
  })

  it('a blank programme cannot be saved until it is filled in', () => {
    expect(programSchema.safeParse({ ...blankProgram(), slug: 'x' }).success).toBe(false)
  })

  it('tells draft, live, edited and hidden apart', () => {
    expect(liveState({ onWeb: false, draft: a, live: null })).toBe('draft')
    expect(liveState({ onWeb: true, draft: a, live: a })).toBe('live')
    expect(liveState({ onWeb: true, draft: { ...a, title: 'Khác' }, live: a })).toBe('changed')
    expect(liveState({ onWeb: false, draft: a, live: a })).toBe('hidden')
  })
})

describe('ảnh bìa chương trình mẫu', () => {
  it('no two programmes share a cover', () => {
    const covers = programs.map((p) => p.image.src).filter(Boolean)
    expect(new Set(covers).size).toBe(covers.length)
  })
})
