import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { SEED_ARTICLES, seedArticleBody } from '@/lib/content/seed-articles'
import { renderArticleSeedSql } from '@/lib/content/seed-articles-sql'
import { articleBodySchema } from '@/modules/content/schemas/content.schema'
import { CONTENT_CATEGORY_PRESETS } from '@/constants/content'
import { RESERVED_ARTICLE_SLUGS, slugify } from '@/modules/content/domain/article-content'

const SEED_FILE = join(process.cwd(), 'database/seeds/0013_content_hub_articles.sql')

describe('launch articles', () => {
  it('every body passes the same validation as the CMS', () => {
    for (const article of SEED_ARTICLES) {
      const parsed = articleBodySchema.safeParse(seedArticleBody(article))
      expect(parsed.success, `${article.slug}: ${parsed.error?.message}`).toBe(true)
    }
  })

  it('slugs are clean, unique and never collide with a category or reserved word', () => {
    const categorySlugs = new Set(CONTENT_CATEGORY_PRESETS.map((c) => c.slug))
    const slugs = SEED_ARTICLES.map((a) => a.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
    for (const slug of slugs) {
      expect(slugify(slug)).toBe(slug)
      expect(categorySlugs.has(slug)).toBe(false)
      expect(RESERVED_ARTICLE_SLUGS.has(slug)).toBe(false)
    }
  })

  it('every article belongs to a known category and NewsArticle is only used for company news', () => {
    const categorySlugs = new Set(CONTENT_CATEGORY_PRESETS.map((c) => c.slug))
    for (const article of SEED_ARTICLES) {
      expect(categorySlugs.has(article.categorySlug)).toBe(true)
      expect(article.schemaType === 'NewsArticle').toBe(article.categorySlug === 'tin-minh-viet')
      expect(article.seoDescription.length).toBeLessThanOrEqual(170)
    }
  })

  it('the committed seed SQL matches the TS source', () => {
    const generated = renderArticleSeedSql()
    if (process.env.UPDATE_ARTICLE_SEED === '1') writeFileSync(SEED_FILE, generated)
    expect(readFileSync(SEED_FILE, 'utf8')).toBe(generated)
  })
})
