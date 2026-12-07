import { describe, expect, it } from 'vitest'
import { articleCreateSchema } from '@/modules/content/schemas/content.schema'
import { articleBodyIssues, articleZodErrorMessage } from '@/lib/content/article-body-issues'
import { joinArticleBody, splitArticleBody, textToArticleBlocks } from '@/lib/content/article-form-codec'

const LABELS = { title: 'Tiêu đề', excerpt: 'Tóm tắt', body: 'Nội dung' }
const longSentence = (n: number) => 'Đoàn khách Minh Việt khám phá Hà Giang mùa hoa tam giác mạch. '.repeat(n).trim()

describe('article body length messages', () => {
  it('reproduces the owner bug: a long line marked as heading', () => {
    const body = joinArticleBody(`Mở bài.\n\n## ${longSentence(5)}\n\nĐoạn kết.`, [], '')
    const input = { websiteId: '00000000-0000-4000-8000-000000000001', primaryCategoryId: '00000000-0000-4000-8000-000000000002', locale: 'vi', title: 'Bài thử', body }
    const parsed = articleCreateSchema.safeParse(input)
    expect(parsed.success).toBe(false)
    // Before the fix the editor showed this raw English text.
    expect(parsed.error!.issues[0].message).toMatch(/Too big.*200/)
    const message = articleZodErrorMessage(parsed.error!, input, LABELS)
    expect(message).toContain('Tiêu đề mục “Đoàn khách Minh Việt')
    expect(message).toContain('tối đa 200 ký tự')
    expect(message).toContain('bỏ dấu “##”')
    expect(message).not.toMatch(/Too big|expected/)
  })

  it('a long article body itself is not limited to 200 characters', () => {
    const text = Array.from({ length: 40 }, (_, i) => `Đoạn ${i + 1}: ${longSentence(4)}`).join('\n\n')
    const body = joinArticleBody(`## Lịch trình\n\n${text}`, [], '')
    expect(text.length).toBeGreaterThan(9000)
    expect(articleBodyIssues(body)).toEqual([])
    expect(articleCreateSchema.safeParse({ websiteId: '00000000-0000-4000-8000-000000000001', primaryCategoryId: '00000000-0000-4000-8000-000000000002', title: 'Bài dài', body }).success).toBe(true)
  })

  it('splits a pasted text with no blank lines instead of failing at 5000 characters', () => {
    const lines = Array.from({ length: 150 }, () => longSentence(1))
    const blocks = textToArticleBlocks(lines.join('\n'), [])
    expect(blocks.length).toBeGreaterThan(1)
    expect(blocks.every((b) => b.type === 'paragraph' && b.text.length <= 5000)).toBe(true)
    // No word lost.
    const joined = blocks.map((b) => (b.type === 'paragraph' ? b.text : '')).join(' ')
    expect(joined).toBe(lines.join(' '))
    expect(articleBodyIssues(blocks)).toEqual([])
  })

  it('splits one huge line by sentence and keeps every word', () => {
    const line = longSentence(120)
    expect(line.length).toBeGreaterThan(5000)
    const blocks = textToArticleBlocks(line, [])
    expect(blocks.length).toBe(2)
    expect(blocks.map((b) => (b.type === 'paragraph' ? b.text : '')).join(' ')).toBe(line)
  })

  it('splits a list over 50 lines into two lists', () => {
    const blocks = textToArticleBlocks(Array.from({ length: 60 }, (_, i) => `- Mục ${i + 1}`).join('\n'), [])
    expect(blocks.map((b) => (b.type === 'list' ? b.items.length : 0))).toEqual([50, 10])
  })

  it('short articles round-trip unchanged (no data loss on re-save)', () => {
    const text = '## Giới thiệu\n\nĐoạn một.\n\n- a\n- b\n\n> Trích dẫn\n\n! Lưu ý'
    const blocks = joinArticleBody(text, [], 'Nguồn: https://example.com')
    const split = splitArticleBody(blocks)
    expect(joinArticleBody(split.text, split.kept, split.sources)).toEqual(blocks)
  })

  it('other fields get a Vietnamese message with the limit', () => {
    const input = { websiteId: '00000000-0000-4000-8000-000000000001', primaryCategoryId: '00000000-0000-4000-8000-000000000002', title: 'Bài', excerpt: 'x'.repeat(520) }
    const parsed = articleCreateSchema.safeParse(input)
    expect(articleZodErrorMessage(parsed.error!, input, LABELS)).toBe('Dữ liệu chưa hợp lệ ở “Tóm tắt”: quá dài, tối đa 500 ký tự (hiện có 520 ký tự).')
  })
})
