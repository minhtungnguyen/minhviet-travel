import { describe, expect, it } from 'vitest'
import { groupImages, imageEntries, joinArticleBody, markerFor, moveInGroup, removeFromGroup, splitArticleBody, textToArticleBlocks, ungroupImages, updateKeptBlock } from '@/lib/content/article-form-codec'
import type { ArticleBlock } from '@/modules/content/schemas/content.schema'

const IMAGE: ArticleBlock = { type: 'image', src: '/images/tin-tuc/a.jpg', alt: 'Đoàn khách tại Đà Nẵng' }

describe('article form codec', () => {
  it('keeps images in place through a round trip', () => {
    const blocks: ArticleBlock[] = [
      { type: 'paragraph', text: 'Mở bài.' },
      IMAGE,
      { type: 'heading', level: 3, text: 'Mục nhỏ' },
      { type: 'list', ordered: true, items: ['Bước 1', 'Bước 2'] },
      { type: 'quote', text: 'Câu nói' },
      { type: 'callout', tone: 'tip', text: 'Lưu ý' },
      { type: 'heading', level: 2, text: 'Nguồn tham khảo' },
      { type: 'list', ordered: false, items: ['Tổng cục Du lịch: https://vietnamtourism.gov.vn'] },
    ]
    const split = splitArticleBody(blocks)
    expect(split.sources).toBe('Tổng cục Du lịch: https://vietnamtourism.gov.vn')
    expect(split.kept).toEqual([IMAGE])
    expect(split.text).toContain('[[#1 Ảnh: Đoàn khách tại Đà Nẵng]]')
    expect(joinArticleBody(split.text, split.kept, split.sources)).toEqual(blocks)
  })

  it('drops a block whose marker line was deleted', () => {
    expect(textToArticleBlocks('Một đoạn.', [IMAGE])).toEqual([{ type: 'paragraph', text: 'Một đoạn.' }])
  })

  it('adds no sources section when the field is empty', () => {
    expect(joinArticleBody('Xin chào', [], '  \n')).toEqual([{ type: 'paragraph', text: 'Xin chào' }])
  })

  it('treats a single # as a section heading', () => {
    expect(textToArticleBlocks('# Lịch trình\n\nNgày 1')).toEqual([
      { type: 'heading', level: 2, text: 'Lịch trình' },
      { type: 'paragraph', text: 'Ngày 1' },
    ])
  })
})

describe('photo groups in the editor', () => {
  const img = (n: number): ArticleBlock => ({ type: 'image', src: `/p${n}.jpg`, alt: `Ảnh ${n}`, width: 900, height: 1600 })

  it('lists consecutive single photos as one run and groups as their own entry', () => {
    const kept = [img(1), img(2), img(3)]
    const text = `Mở bài\n\n${markerFor(0, kept[0])}\n\n${markerFor(1, kept[1])}\n\nĐoạn giữa\n\n${markerFor(2, kept[2])}`
    const entries = imageEntries(text, kept)
    expect(entries.map((e) => (e.kind === 'images' ? e.keptIndexes : e.keptIndex))).toEqual([[0, 1], [2]])
  })

  it('groups photos with a layout in place, and ungroups them back', () => {
    const kept = [img(1), img(2)]
    const text = `A\n\n${markerFor(0, kept[0])}\n\n${markerFor(1, kept[1])}\n\nB`
    const grouped = groupImages({ text, kept }, [0, 1], 'row', 2)
    const blocks = textToArticleBlocks(grouped.text, grouped.kept)
    expect(blocks.map((b) => b.type)).toEqual(['paragraph', 'gallery', 'paragraph'])
    const gallery = blocks[1]
    expect(gallery.type === 'gallery' && [gallery.layout, gallery.perRow, gallery.images.length, gallery.images[0].width]).toEqual(['row', 2, 2, 900])
    expect(grouped.text).toContain('Hàng ngang')

    const back = ungroupImages(grouped, 2)
    expect(textToArticleBlocks(back.text, back.kept)).toEqual([{ type: 'paragraph', text: 'A' }, img(1), img(2), { type: 'paragraph', text: 'B' }])
  })

  it('changes layout and refreshes the marker line', () => {
    const gallery: ArticleBlock = { type: 'gallery', images: [{ src: '/a.jpg', alt: 'a' }, { src: '/b.jpg', alt: 'b' }] }
    const edit = { text: `x\n\n${markerFor(0, gallery)}`, kept: [gallery] }
    expect(edit.text).toContain('Tự động')
    const next = updateKeptBlock(edit, 0, { ...gallery, layout: 'slider' })
    expect(next.text).toContain('Slider')
    expect(textToArticleBlocks(next.text, next.kept)[1]).toMatchObject({ layout: 'slider' })
  })

  it('removing a photo from a 2-photo group leaves a single photo; move swaps order', () => {
    const gallery: ArticleBlock = { type: 'gallery', layout: 'masonry', images: [{ src: '/a.jpg', alt: 'a' }, { src: '/b.jpg', alt: 'b' }] }
    const edit = { text: markerFor(0, gallery), kept: [gallery] }
    const moved = moveInGroup(edit, 0, 0, 1)
    expect(textToArticleBlocks(moved.text, moved.kept)[0]).toMatchObject({ images: [{ src: '/b.jpg' }, { src: '/a.jpg' }] })
    const removed = removeFromGroup(edit, 0, 0)
    expect(textToArticleBlocks(removed.text, removed.kept)).toEqual([{ type: 'image', src: '/b.jpg', alt: 'b' }])
  })
})
