import { describe, expect, it } from 'vitest'
import {
  buildSearchText,
  buildTableOfContents,
  canTransition,
  estimateReadingMinutes,
  permissionForTransition,
  slugify,
} from '@/modules/content/domain/article-content'
import { articleBlockSchema, articleCreateSchema, safeHrefSchema } from '@/modules/content/schemas/content.schema'
import type { ArticleBlock } from '@/modules/content/schemas/content.schema'

describe('slugify', () => {
  it('strips Vietnamese diacritics and đ', () => {
    expect(slugify('Đà Nẵng: 5 điều cần biết!')).toBe('da-nang-5-dieu-can-biet')
    expect(slugify('Visa Hàn Quốc 2026 — hồ sơ cần chuẩn bị')).toBe('visa-han-quoc-2026-ho-so-can-chuan-bi')
  })

  it('cuts long titles on a word boundary', () => {
    const slug = slugify('kinh nghiệm du lịch '.repeat(20), 60)
    expect(slug.length).toBeLessThanOrEqual(60)
    expect(slug.endsWith('-')).toBe(false)
  })

  it('returns empty for symbols only', () => {
    expect(slugify('!!!')).toBe('')
  })
})

describe('table of contents', () => {
  it('gives unique anchors to duplicate headings', () => {
    const body: ArticleBlock[] = [
      { type: 'heading', level: 2, text: 'Chuẩn bị' },
      { type: 'paragraph', text: 'x' },
      { type: 'heading', level: 3, text: 'Chuẩn bị' },
    ]
    expect(buildTableOfContents(body)).toEqual([
      { id: 'chuan-bi', text: 'Chuẩn bị', level: 2 },
      { id: 'chuan-bi-2', text: 'Chuẩn bị', level: 3 },
    ])
  })
})

describe('search text and reading time', () => {
  it('folds diacritics so "da nang" matches "Đà Nẵng"', () => {
    expect(buildSearchText('Đà Nẵng mùa hè', null, [])).toContain('da nang')
  })

  it('reading time is at least one minute', () => {
    expect(estimateReadingMinutes([])).toBe(1)
    expect(estimateReadingMinutes([{ type: 'paragraph', text: 'từ '.repeat(1000) }])).toBe(5)
  })
})

describe('workflow', () => {
  it('blocks skipping review', () => {
    expect(canTransition('DRAFT', 'PUBLISHED')).toBe(false)
    expect(canTransition('APPROVED', 'PUBLISHED')).toBe(true)
  })

  it('maps each transition to the permission the DB guard also checks', () => {
    expect(permissionForTransition('PUBLISHED', 'APPROVED')).toBe('content.article.publish')
    expect(permissionForTransition('DRAFT', 'PUBLISHED')).toBe('content.article.publish')
    expect(permissionForTransition('APPROVED', 'IN_REVIEW')).toBe('content.article.review')
    expect(permissionForTransition('IN_REVIEW', 'DRAFT')).toBe('content.article.update')
  })
})

describe('article body schema', () => {
  it('rejects unsafe CTA links', () => {
    expect(safeHrefSchema.safeParse('javascript:alert(1)').success).toBe(false)
    expect(safeHrefSchema.safeParse('//evil.example').success).toBe(false)
    expect(safeHrefSchema.safeParse('/contact').success).toBe(true)
    expect(safeHrefSchema.safeParse('tel:0934368132').success).toBe(true)
  })

  it('rejects unknown block types and extra fields (no raw HTML block)', () => {
    expect(articleBlockSchema.safeParse({ type: 'html', html: '<script>' }).success).toBe(false)
    expect(articleBlockSchema.safeParse({ type: 'paragraph', text: 'a', html: '<b>' }).success).toBe(false)
  })

  it('image needs exactly one source', () => {
    expect(articleBlockSchema.safeParse({ type: 'image', alt: 'a' }).success).toBe(false)
    expect(articleBlockSchema.safeParse({ type: 'image', alt: 'a', src: '/dest-japan.webp' }).success).toBe(true)
    expect(articleBlockSchema.safeParse({ type: 'image', alt: 'a', src: 'https://x.test/a.jpg' }).success).toBe(false)
  })

  it('defaults locale and schema type on create', () => {
    const parsed = articleCreateSchema.parse({
      websiteId: '00000000-0000-4000-8000-000000000003',
      title: 'Bài viết',
      primaryCategoryId: '00000000-0000-4000-8000-000000000099',
    })
    expect(parsed.locale).toBe('vi')
    expect(parsed.schemaType).toBe('Article')
  })
})
