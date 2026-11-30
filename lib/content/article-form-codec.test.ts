import { describe, expect, it } from 'vitest'
import { joinArticleBody, splitArticleBody, textToArticleBlocks } from '@/lib/content/article-form-codec'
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
