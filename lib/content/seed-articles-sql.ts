import { SEED_ARTICLES, seedArticleBody, type SeedArticle } from '@/lib/content/seed-articles'
import { buildSearchText, estimateReadingMinutes } from '@/modules/content/domain/article-content'

/**
 * Renders lib/content/seed-articles.ts as database/seeds/0013_content_hub_articles.sql.
 * The committed SQL is checked against this output by seed-articles.test.ts;
 * regenerate with: UPDATE_ARTICLE_SEED=1 pnpm vitest run lib/content/seed-articles.test.ts
 */

function literal(value: string | null): string {
  return value === null ? 'null' : `'${value.replace(/'/g, "''")}'`
}

function row(article: SeedArticle): string {
  const body = seedArticleBody(article)
  return `  (${[
    literal(article.slug),
    literal(article.categorySlug),
    literal(article.title),
    literal(article.excerpt),
    `${literal(JSON.stringify(body))}::jsonb`,
    literal(buildSearchText(article.title, article.excerpt, body)),
    literal(article.coverImagePath),
    literal(article.schemaType),
    String(article.isFeatured),
    String(estimateReadingMinutes(body)),
    `${literal(article.publishedAt)}::timestamptz`,
    literal(article.seoTitle),
    literal(article.seoDescription),
    literal(article.focusKeyword),
  ].join(',\n    ')})`
}

export function renderArticleSeedSql(articles: SeedArticle[] = SEED_ARTICLES): string {
  return `-- 0013_content_hub_articles.sql
-- GENERATED from lib/content/seed-articles.ts by lib/content/seed-articles-sql.ts.
-- Do not edit by hand: edit the TS file and regenerate.
--
-- Launch articles of the Content Hub, published under the
-- "Ban biên tập Minh Việt Travel" byline, with their SEO rows.
-- Requires migrations 0020 + 0021, policies 0008 and seeds/0012.
-- Idempotent: an article whose slug already exists is left untouched,
-- so edits made later in the CMS are never overwritten.

with src (slug, category_slug, title, excerpt, body, search_text, cover_image_path, schema_type, is_featured, reading_minutes, published_at, seo_title, seo_description, focus_keyword) as (
  values
${articles.map(row).join(',\n')}
),
site as (
  select id from websites where lower(domain) = 'minhviettravel.com'
),
author as (
  select id from content_authors where lower(slug) = 'ban-bien-tap'
),
inserted as (
  insert into content_articles (
    website_id, locale, slug, primary_category_id, author_id, status, title, excerpt, body, search_text,
    cover_image_path, schema_type, is_featured, reading_minutes, published_at, content_modified_at
  )
  select site.id, 'vi', src.slug, c.id, (select id from author), 'PUBLISHED', src.title, src.excerpt, src.body, src.search_text,
    src.cover_image_path, src.schema_type, src.is_featured, src.reading_minutes, src.published_at, src.published_at
  from src
  cross join site
  join content_categories c on c.website_id = site.id and c.locale = 'vi' and lower(c.slug) = src.category_slug and c.deleted_at is null
  on conflict (website_id, locale, lower(slug)) where deleted_at is null do nothing
  returning id, website_id, slug
)
insert into seo_metadata (website_id, locale, entity_type, entity_id, title, meta_description, slug, focus_keyword, is_indexed, is_followed)
select i.website_id, 'vi', 'content_article', i.id, src.seo_title, src.seo_description, 'tin-tuc/' || i.slug, src.focus_keyword, true, true
from inserted i
join src on src.slug = i.slug
on conflict (website_id, entity_type, entity_id, locale) do nothing;
`
}
