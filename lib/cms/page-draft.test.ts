import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { buildDraftSections, stableStringify } from '@/lib/cms/page-draft'
import { applyContentOverrides } from '@/lib/cms/page-overrides'

const schema = z.object({
  hero: z.object({ title: z.string().min(1), image: z.object({ src: z.string().min(1), alt: z.string().min(1) }) }),
  intro: z.object({ text: z.string().min(1) }),
  rates: z.array(z.number()),
})
const seed = {
  hero: { title: 'Visa nhanh', image: { src: '/a.webp', alt: 'Ảnh A' } },
  intro: { text: 'Giới thiệu' },
  rates: [1, 2, 3],
}

describe('stableStringify', () => {
  it('ignores key order', () => {
    expect(stableStringify({ b: 1, a: { d: 2, c: 3 } })).toBe(stableStringify({ a: { c: 3, d: 2 }, b: 1 }))
  })
})

describe('buildDraftSections', () => {
  it('stores only the sections that changed', () => {
    const edited = { ...seed, hero: { ...seed.hero, image: { src: 'https://x.supabase.co/storage/v1/object/public/media-public/b.webp', alt: 'Ảnh B' } } }
    const result = buildDraftSections(schema, seed, edited)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.changedKeys).toEqual(['hero'])
    expect(result.sections).toHaveLength(1)
    expect(result.sections[0].blocks[0].config).toEqual(edited.hero)
  })

  it('round-trips through the public merge', () => {
    const edited = { ...seed, intro: { text: 'Giới thiệu mới' } }
    const result = buildDraftSections(schema, seed, edited)
    if (!result.ok) throw new Error('expected ok')
    const merged = applyContentOverrides(schema, seed, result.sections)
    expect(merged.content).toEqual(edited)
  })

  it('rejects invalid content with readable paths', () => {
    const result = buildDraftSections(schema, seed, { ...seed, hero: { ...seed.hero, title: '' } })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors[0].path).toBe('hero.title')
  })

  it('never lets a read-only key change', () => {
    const result = buildDraftSections(schema, seed, { ...seed, rates: [9, 9, 9] }, ['rates'])
    if (!result.ok) throw new Error('expected ok')
    expect(result.sections).toEqual([])
  })
})
