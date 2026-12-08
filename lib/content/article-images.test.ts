import { describe, expect, it } from 'vitest'
import { autoRows, fixedRows, orientationOf, rowSizes, segmentArticleBody } from '@/lib/content/article-images'
import { articleBlockSchema, type ArticleBlock } from '@/modules/content/schemas/content.schema'

const P = { width: 900, height: 1600 } // portrait
const L = { width: 1600, height: 900 } // landscape
const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`

describe('orientationOf', () => {
  it('tells portrait, landscape, square and unknown apart', () => {
    expect(orientationOf(900, 1600)).toBe('portrait')
    expect(orientationOf(1600, 900)).toBe('landscape')
    expect(orientationOf(1000, 1050)).toBe('square')
    expect(orientationOf(undefined, 900)).toBe('unknown')
  })
})

describe('rows', () => {
  it('never leaves a lone photo on the last row of 3', () => {
    expect(rowSizes(4, 3)).toEqual([2, 2])
    expect(rowSizes(5, 3)).toEqual([3, 2])
    expect(rowSizes(7, 3)).toEqual([3, 2, 2])
    expect(rowSizes(6, 3)).toEqual([3, 3])
    expect(rowSizes(5, 2)).toEqual([2, 2, 1])
  })
  it('row layout defaults to 2 a row for 2 or 4 photos, else 3', () => {
    expect(fixedRows([1, 2, 3, 4]).map((r) => r.length)).toEqual([2, 2])
    expect(fixedRows([1, 2, 3]).map((r) => r.length)).toEqual([3])
    expect(fixedRows([1, 2, 3], 2).map((r) => r.length)).toEqual([2, 1])
  })
  it('auto pairs consecutive portraits and gives a landscape its own row', () => {
    const rows = autoRows([P, P, L, P, P, P, P])
    expect(rows.map((r) => r.length)).toEqual([2, 1, 2, 2])
    expect(rows[1][0]).toBe(L)
  })
  it('auto keeps a photo of unknown size on its own row', () => {
    expect(autoRows([P, {}, P]).map((r) => r.length)).toEqual([1, 1, 1])
  })
})

describe('segmentArticleBody', () => {
  const resolve = (ref: { mediaId?: string; src?: string }) => ref.src ?? (ref.mediaId ? `https://cdn/${ref.mediaId}` : undefined)

  it('merges consecutive single photos of old posts into one auto group', () => {
    const blocks: ArticleBlock[] = [
      { type: 'paragraph', text: 'A' },
      { type: 'image', mediaId: id(1), alt: 'a' },
      { type: 'image', mediaId: id(2), alt: 'b' },
      { type: 'paragraph', text: 'B' },
      { type: 'image', src: '/x.jpg', alt: 'c' },
    ]
    const segments = segmentArticleBody(blocks, resolve, (ref) => (ref.mediaId === id(1) ? P : undefined))
    expect(segments.map((s) => s.kind)).toEqual(['block', 'images', 'block', 'images'])
    const group = segments[1]
    expect(group.kind === 'images' && group.images.map((i) => [i.src, i.width])).toEqual([
      [`https://cdn/${id(1)}`, 900],
      [`https://cdn/${id(2)}`, undefined],
    ])
    expect(group.kind === 'images' && group.layout).toBe('auto')
  })

  it('keeps a gallery layout, and an old gallery without layout is auto', () => {
    const blocks: ArticleBlock[] = [
      { type: 'gallery', images: [{ src: '/a.jpg', alt: 'a', ...P }, { src: '/b.jpg', alt: 'b' }], layout: 'slider' },
      { type: 'gallery', images: [{ src: '/a.jpg', alt: 'a' }, { src: '/b.jpg', alt: 'b' }] },
    ]
    const segments = segmentArticleBody(blocks, resolve)
    expect(segments.map((s) => s.kind === 'images' && s.layout)).toEqual(['slider', 'auto'])
  })

  it('skips a photo whose file is gone', () => {
    const segments = segmentArticleBody([{ type: 'image', mediaId: id(3), alt: 'x' }], () => undefined)
    expect(segments).toEqual([])
  })
})

describe('schema', () => {
  it('accepts posts saved before layouts existed and the new fields', () => {
    expect(articleBlockSchema.safeParse({ type: 'gallery', images: [{ src: '/a.jpg', alt: 'a' }, { src: '/b.jpg', alt: 'b' }] }).success).toBe(true)
    expect(
      articleBlockSchema.safeParse({ type: 'gallery', layout: 'row', perRow: 3, images: [{ src: '/a.jpg', alt: 'a', width: 900, height: 1600, caption: 'c' }, { src: '/b.jpg', alt: 'b' }] }).success,
    ).toBe(true)
    expect(articleBlockSchema.safeParse({ type: 'image', src: '/a.jpg', alt: 'a', width: 900, height: 1600 }).success).toBe(true)
    expect(articleBlockSchema.safeParse({ type: 'gallery', layout: 'grid', images: [{ src: '/a.jpg', alt: 'a' }, { src: '/b.jpg', alt: 'b' }] }).success).toBe(false)
  })
})
