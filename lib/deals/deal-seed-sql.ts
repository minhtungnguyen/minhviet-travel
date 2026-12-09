import { buildSearchText, estimateReadingMinutes } from '@/modules/content/domain/article-content'
import { SEED_DEALS, type SeedDeal } from '@/lib/deals/deal-seed'
import { DEFAULT_DEAL_LANDING } from '@/lib/deals/deal-config'

/**
 * Seed 0015 is already applied on production, so its page settings stay as
 * they were. The block texts added for brief item 14 (ownTitle…partnerNote)
 * come from DEFAULT_DEAL_LANDING at read time, no seed needed.
 */
const SEED_0015_KEYS = ['heroTitle', 'heroHighlight', 'heroSubtitle', 'heroImages', 'zaloGroupUrl', 'zaloGroupName', 'zaloGroupPitch', 'hotline'] as const
const SEED_0015_LANDING = Object.fromEntries(SEED_0015_KEYS.map((k) => [k, DEFAULT_DEAL_LANDING[k]]))

/**
 * Renders lib/deals/deal-seed.ts as database/seeds/0015_content_deals.sql.
 * The committed SQL is checked against this output by deal-seed.test.ts;
 * regenerate with: UPDATE_DEAL_SEED=1 pnpm vitest run lib/deals/deal-seed.test.ts
 */

function literal(value: string | null): string {
  return value === null ? 'null' : `'${value.replace(/'/g, "''")}'`
}

function row(seed: SeedDeal): string {
  return `  (${[
    literal(seed.slug),
    literal(seed.title),
    literal(seed.excerpt),
    `${literal(JSON.stringify(seed.body))}::jsonb`,
    literal(buildSearchText(seed.title, seed.excerpt, seed.body)),
    literal(seed.coverImagePath),
    String(seed.isFeatured),
    String(estimateReadingMinutes(seed.body)),
    `${literal(JSON.stringify(seed.deal))}::jsonb`,
  ].join(',\n    ')})`
}

export function renderDealSeedSql(deals: SeedDeal[] = SEED_DEALS): string {
  return `-- 0015_content_deals.sql
-- GENERATED from lib/deals/deal-seed.ts by lib/deals/deal-seed-sql.ts.
-- Do not edit by hand: edit the TS file and regenerate.
--
-- 1. The "Ưu đãi" category that holds every promotion, with the default
--    settings of the /uu-dai page (editable in Admin → Ưu đãi).
-- 2. SAMPLE promotions loaded as DRAFT: they are templates for staff and
--    never appear on the site until someone edits and publishes them.
--
-- Requires migrations 0020, 0021, 0023 and seeds/0012.
-- Idempotent: an existing category keeps its edited settings, and a sample
-- whose slug already exists is left untouched.

insert into content_categories (website_id, locale, slug, name, description, position, landing)
select w.id, 'vi', 'uu-dai', 'Ưu đãi', 'Chương trình khuyến mãi của Minh Việt Travel.', 9, ${literal(JSON.stringify(SEED_0015_LANDING))}::jsonb
from websites w
where lower(w.domain) = 'minhviettravel.com'
on conflict (website_id, locale, lower(slug)) where deleted_at is null
do update set landing = coalesce(content_categories.landing, excluded.landing);

with src (slug, title, excerpt, body, search_text, cover_image_path, is_featured, reading_minutes, deal) as (
  values
${deals.map(row).join(',\n')}
),
site as (
  select id from websites where lower(domain) = 'minhviettravel.com'
),
author as (
  select id from content_authors where lower(slug) = 'ban-bien-tap'
)
insert into content_articles (
  website_id, locale, slug, primary_category_id, author_id, status, title, excerpt, body, search_text,
  cover_image_path, schema_type, is_featured, reading_minutes, deal
)
select site.id, 'vi', src.slug, c.id, (select id from author), 'DRAFT', src.title, src.excerpt, src.body, src.search_text,
  src.cover_image_path, 'Article', src.is_featured, src.reading_minutes, src.deal
from src
cross join site
join content_categories c on c.website_id = site.id and c.locale = 'vi' and lower(c.slug) = 'uu-dai' and c.deleted_at is null
on conflict (website_id, locale, lower(slug)) where deleted_at is null do nothing;
`
}
