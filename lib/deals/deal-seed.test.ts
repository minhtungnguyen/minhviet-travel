import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { SEED_DEALS } from '@/lib/deals/deal-seed'
import { renderDealSeedSql } from '@/lib/deals/deal-seed-sql'
import { DEFAULT_DEAL_LANDING, DEAL_GROUPS } from '@/lib/deals/deal-config'
import { compareDeals, countdownTo, dealState, remainingLabel } from '@/lib/deals/deal-status'
import { articleBodySchema } from '@/modules/content/schemas/content.schema'
import { dealLandingSchema, dealSchema, DEAL_GROUP_KEYS } from '@/modules/content/schemas/deal.schema'
import { CONTENT_CATEGORY_PRESETS } from '@/constants/content'
import { RESERVED_ARTICLE_SLUGS, slugify } from '@/modules/content/domain/article-content'

const SEED_FILE = join(process.cwd(), 'database/seeds/0015_content_deals.sql')

describe('sample deals', () => {
  it('pass the same validation as Admin', () => {
    for (const seed of SEED_DEALS) {
      const deal = dealSchema.safeParse(seed.deal)
      expect(deal.success, `${seed.slug}: ${deal.error?.message}`).toBe(true)
      expect(articleBodySchema.safeParse(seed.body).success, seed.slug).toBe(true)
      expect(seed.deal.isSample, `${seed.slug} must be marked as sample`).toBe(true)
    }
    expect(dealLandingSchema.safeParse(DEFAULT_DEAL_LANDING).success).toBe(true)
  })

  it('have clean, unique slugs that never collide with a category', () => {
    const categorySlugs = new Set([...CONTENT_CATEGORY_PRESETS.map((c) => c.slug), 'uu-dai'])
    const slugs = SEED_DEALS.map((d) => d.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
    for (const slug of slugs) {
      expect(slugify(slug)).toBe(slug)
      expect(categorySlugs.has(slug)).toBe(false)
      expect(RESERVED_ARTICLE_SLUGS.has(slug)).toBe(false)
    }
  })

  it('every group key has a label', () => {
    expect(DEAL_GROUPS.map((g) => g.key).sort()).toEqual([...DEAL_GROUP_KEYS].sort())
  })

  it('the committed seed SQL matches the TS source', () => {
    const generated = renderDealSeedSql()
    if (process.env.UPDATE_DEAL_SEED === '1') writeFileSync(SEED_FILE, generated)
    expect(readFileSync(SEED_FILE, 'utf8')).toBe(generated)
  })
})

describe('deal timing', () => {
  const now = new Date('2026-12-01T00:00:00Z')
  it('moves a deal to ended once the deadline passes, and upcoming before it starts', () => {
    expect(dealState({ endsAt: '2026-11-30T23:59:59Z' }, now)).toBe('ended')
    expect(dealState({ endsAt: '2026-12-31T00:00:00Z' }, now)).toBe('active')
    expect(dealState({ startsAt: '2026-12-10T00:00:00Z', endsAt: '2026-12-31T00:00:00Z' }, now)).toBe('upcoming')
  })
  it('counts down and labels the remaining time', () => {
    expect(countdownTo('2026-12-02T01:02:03Z', now)).toMatchObject({ days: 1, hours: 1, minutes: 2, seconds: 3 })
    expect(remainingLabel('2026-12-04T00:00:00Z', now)).toBe('Còn 3 ngày')
    expect(remainingLabel('2026-12-01T05:30:00Z', now)).toBe('Còn 5 giờ')
    expect(remainingLabel('2026-11-01T00:00:00Z', now)).toBe('Đã kết thúc')
  })
  it('sorts running deals by nearest deadline, ended ones last', () => {
    const make = (endsAt: string, isFeatured = false) => ({ isFeatured, deal: dealSchema.parse({ group: 'khac', badge: 'x', endsAt }) })
    const items = [make('2026-11-20T00:00:00Z'), make('2027-01-01T00:00:00Z'), make('2026-12-05T00:00:00Z')]
    const sorted = [...items].sort((a, b) => compareDeals(a, b, now)).map((i) => i.deal.endsAt)
    expect(sorted).toEqual(['2026-12-05T00:00:00Z', '2027-01-01T00:00:00Z', '2026-11-20T00:00:00Z'])
  })
})
