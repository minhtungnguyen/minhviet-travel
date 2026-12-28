import 'server-only'
import { loadPublicMediaSizes, type MediaSizes } from '@/lib/content/media-sizes'
import { cache } from 'react'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { publicDataFetch } from '@/shared/cache/public-data'
import { getPublicEnv } from '@/shared/env'
import { SupabaseContentRepository } from '@/modules/content/infrastructure/content.repository'
import type { ContentArticle, ContentAuthor, ContentCategory, ContentSchemaType } from '@/modules/content/domain/types'
import type { ArticleBlock } from '@/modules/content/schemas/content.schema'
import { brandCoverImages, coverDate } from '@/lib/brand-cover/cover'
import { orderCategoryTree } from '@/modules/content/domain/category-tree'
import { buildTableOfContents, foldVietnamese, type TocEntry } from '@/modules/content/domain/article-content'
import { getInsuranceArticles } from '@/lib/insurance/insurance-repository'
import { SEED_ARTICLES, seedArticleBody, type SeedArticle } from '@/lib/content/seed-articles'
import { estimateReadingMinutes } from '@/modules/content/domain/article-content'
import {
  CONTENT_CATEGORY_PRESETS,
  CONTENT_WEBSITE_DOMAIN,
  DEFAULT_ARTICLE_IMAGE,
  MIN_ARTICLES_TO_INDEX_CATEGORY,
  articlePath,
} from '@/constants/content'
import { DEAL_CATEGORY_SLUG, dealPath } from '@/lib/deals/deal-config'
import { isAutoStoredSeoTitle } from '@/lib/seo/meta-text'
import { articleAutoSeo, bodyLeadParagraphs } from '@/lib/seo/auto-seo'
import { ServiceTopicRepository } from '@/modules/content/infrastructure/service-topic.repository'

/**
 * The one seam every public Content Hub page (/tin-tuc/**, the homepage
 * news block, sitemap) reads through.
 *
 * Sources, merged:
 *   1. Published rows of content_articles (Supabase, anon key, RLS-gated).
 *   2. The 6 existing "Kiến thức bảo hiểm" articles, shown as cards that
 *      link to their CURRENT URLs (/insurance/kien-thuc/...). They are not
 *      copied to /tin-tuc, so no URL changes and no duplicate content.
 *
 * Resilient by design: when Supabase is not configured (Preview without
 * env vars) or migration 0020 is not applied yet, the database part is
 * simply empty and the hub still renders categories + the legacy articles.
 */

export type PublicCategory = {
  id: string | null
  slug: string
  /** Set on a child category ("Check in Cát Bà" → "hai-phong"). */
  parentSlug: string | null
  name: string
  description: string
  fallbackImage: string
  /** A parent counts the articles of its children too. */
  articleCount: number
  isIndexable: boolean
}

export type PublicCardCategory = { slug: string; name: string; parent?: { slug: string; name: string } }

export type PublicArticleCard = {
  key: string
  slug: string
  href: string
  title: string
  excerpt: string
  /** `share`: another drawing for link previews (brand covers only, lib/brand-cover). */
  image: { src: string; alt: string; share?: string }
  publishedAt: string
  category: PublicCardCategory | null
  isFeatured: boolean
  readingMinutes: number | null
  source: 'cms' | 'legacy'
}

export type PublicAuthor = Pick<ContentAuthor, 'slug' | 'displayName' | 'positionTitle' | 'bio' | 'expertise' | 'sameAs'> & {
  avatar: string | null
}

export type PublicArticleDetail = PublicArticleCard & {
  id: string
  body: ArticleBlock[]
  toc: TocEntry[]
  modifiedAt: string | null
  schemaType: ContentSchemaType
  author: PublicAuthor | null
  reviewer: PublicAuthor | null
  seo: {
    title: string
    description: string
    ogTitle: string | null
    ogDescription: string | null
    ogImage: string | null
    isIndexed: boolean
    isFollowed: boolean
    canonicalUrl: string | null
  }
  /** Resolved public URLs for image blocks that reference a media asset. */
  mediaUrls: Record<string, string>
  mediaSizes?: MediaSizes
}

export type HubContext = { db: SupabaseClient; repository: SupabaseContentRepository; websiteId: string; storageBaseUrl: string }

let warned = false
function warnOnce(message: string, error?: unknown) {
  if (warned) return
  warned = true
  const detail = error && typeof error === 'object' && 'message' in error ? String((error as { message: unknown }).message) : ''
  console.warn(`[content-hub] ${message}${detail ? `: ${detail}` : ''}`)
}

/** Cookie-less anon client, so public pages stay cacheable (ISR) and never act as a signed-in user. */
export const getHubContext = cache(async (): Promise<HubContext | null> => {
  let env: ReturnType<typeof getPublicEnv>
  try {
    env = getPublicEnv()
  } catch {
    warnOnce('Supabase env not set: serving categories and legacy articles only')
    return null
  }
  try {
    const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: publicDataFetch('content') },
    })
    const { data, error } = await db.from('websites').select('id').ilike('domain', CONTENT_WEBSITE_DOMAIN).maybeSingle()
    if (error || !data) {
      warnOnce('Website not found for the Content Hub domain', error)
      return null
    }
    // Probe once: if migration 0020 is not applied yet, the table is missing.
    const probe = await db.from('content_categories').select('id').limit(1)
    if (probe.error) {
      warnOnce('content_* tables not reachable (migration 0020 not applied?)', probe.error)
      return null
    }
    return {
      db,
      repository: new SupabaseContentRepository(db),
      websiteId: (data as { id: string }).id,
      storageBaseUrl: `${env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/media-public/`,
    }
  } catch (error) {
    warnOnce('Content Hub database unavailable', error)
    return null
  }
})

/** Runs a read against the Content Hub database; returns `fallback` when it is offline or the query fails. */
export async function readContentHub<T>(fallback: T, run: (ctx: HubContext) => Promise<T>): Promise<T> {
  return safely(fallback, run)
}

/** True when the public pages are serving code fallbacks (no Supabase, or migration 0020 missing). */
export async function isContentHubOffline(): Promise<boolean> {
  return (await getHubContext()) === null
}

async function safely<T>(fallback: T, run: (ctx: HubContext) => Promise<T>): Promise<T> {
  const ctx = await getHubContext()
  if (!ctx) return fallback
  try {
    return await run(ctx)
  } catch (error) {
    warnOnce('Content Hub query failed', error)
    return fallback
  }
}

// Legacy (static) articles -------------------------------------------------------

const LEGACY_CATEGORY_SLUG = 'bao-hiem-du-lich'

const getLegacyCards = cache(async (): Promise<PublicArticleCard[]> => {
  const preset = CONTENT_CATEGORY_PRESETS.find((c) => c.slug === LEGACY_CATEGORY_SLUG)
  const articles = await getInsuranceArticles()
  return articles
    .filter((a) => a.isActive)
    .map((a) => ({
      key: `legacy:${a.id}`,
      slug: a.slug,
      href: `/insurance/kien-thuc/${a.slug}`,
      title: a.title,
      excerpt: a.excerpt,
      image: { src: a.image.src, alt: a.image.alt },
      publishedAt: a.publishedAt,
      category: preset ? { slug: preset.slug, name: preset.name } : null,
      isFeatured: false,
      readingMinutes: null,
      source: 'legacy' as const,
    }))
})

// Launch articles when the database is unreachable -----------------------------------
// Same content as database/seeds/0013 (lib/content/seed-articles.ts), so a
// Preview without Supabase shows what production shows from the database.

const isDatabaseOffline = cache(async (): Promise<boolean> => (await getHubContext()) === null)

function seedCard(article: SeedArticle): PublicArticleCard {
  const preset = CONTENT_CATEGORY_PRESETS.find((c) => c.slug === article.categorySlug)
  return {
    key: `seed:${article.slug}`,
    slug: article.slug,
    href: articlePath(article.slug),
    title: article.title,
    excerpt: article.excerpt,
    image: { src: article.coverImagePath, alt: article.coverAlt },
    publishedAt: new Date(article.publishedAt).toISOString(),
    category: preset ? { slug: preset.slug, name: preset.name } : null,
    isFeatured: article.isFeatured,
    readingMinutes: estimateReadingMinutes(seedArticleBody(article)),
    source: 'cms',
  }
}

const getFallbackCards = cache(async (): Promise<PublicArticleCard[]> => ((await isDatabaseOffline()) ? SEED_ARTICLES.map(seedCard) : []))

function seedDetail(article: SeedArticle): PublicArticleDetail {
  const body = seedArticleBody(article)
  return {
    ...seedCard(article),
    id: `seed-${article.slug}`,
    body,
    toc: buildTableOfContents(body),
    modifiedAt: null,
    schemaType: article.schemaType,
    author: { slug: 'ban-bien-tap', displayName: 'Ban biên tập Minh Việt Travel', positionTitle: 'Ban biên tập', bio: null, expertise: [], sameAs: [], avatar: null },
    reviewer: null,
    seo: {
      title: article.seoTitle,
      description: article.seoDescription,
      ogTitle: null,
      ogDescription: null,
      ogImage: null,
      isIndexed: true,
      isFollowed: true,
      canonicalUrl: null,
    },
    mediaUrls: {},
  }
}

// Categories -------------------------------------------------------------------------

const getDbCategories = cache(async (): Promise<{ categories: ContentCategory[]; counts: Map<string, number> } | null> =>
  safely(null, async (ctx) => ({
    categories: await ctx.repository.listCategories(ctx.websiteId, 'vi'),
    counts: await ctx.repository.countPublishedByCategory(ctx.websiteId, 'vi'),
  })),
)

/** Every visible category, children included. Navigation uses getPublicCategories (top level only). */
export const getAllPublicCategories = cache(async (): Promise<PublicCategory[]> => {
  const [db, legacy, fallback] = await Promise.all([getDbCategories(), getLegacyCards(), getFallbackCards()])
  const legacyCount = (slug: string) => legacy.filter((card) => card.category?.slug === slug).length
  const fallbackCount = (slug: string) => fallback.filter((card) => card.category?.slug === slug).length
  const presetBySlug = new Map(CONTENT_CATEGORY_PRESETS.map((p) => [p.slug, p]))

  const base = db?.categories.length
    ? orderCategoryTree(db.categories)
        // Hiding a parent hides its children: listCategories() no longer returns the parent.
        .flatMap((c) => {
          const parent = c.parentId ? db.categories.find((p) => p.id === c.parentId) : null
          return c.parentId && !parent ? [] : [{ ...c, parentSlug: parent?.slug ?? null }]
        })
        .map((c) => ({ id: c.id, slug: c.slug, parentSlug: c.parentSlug, name: c.name, description: c.description ?? presetBySlug.get(c.slug)?.description ?? '', dbCount: db.counts.get(c.id) ?? 0 }))
    : CONTENT_CATEGORY_PRESETS.map((p) => ({ id: null, slug: p.slug, parentSlug: p.parentSlug ?? null, name: p.name, description: p.description, dbCount: fallbackCount(p.slug) }))

  return base.map((c) => {
    const family = base.filter((x) => x.slug === c.slug || x.parentSlug === c.slug)
    const hubCount = family.reduce((sum, x) => sum + x.dbCount, 0)
    const articleCount = hubCount + legacyCount(c.slug)
    return {
      id: c.id,
      slug: c.slug,
      parentSlug: c.parentSlug,
      name: c.name,
      description: c.description,
      fallbackImage: presetBySlug.get(c.slug)?.fallbackImage ?? DEFAULT_ARTICLE_IMAGE,
      articleCount,
      // Legacy cards live on their own URLs, so only hub articles count toward indexing.
      isIndexable: hubCount >= MIN_ARTICLES_TO_INDEX_CATEGORY,
    }
  })
})

/** Top-level categories, for the chips on /tin-tuc. */
export async function getPublicCategories(): Promise<PublicCategory[]> {
  return (await getAllPublicCategories()).filter((c) => c.parentSlug === null)
}

export async function getPublicCategory(slug: string): Promise<PublicCategory | null> {
  const categories = await getAllPublicCategories()
  return categories.find((c) => c.slug === slug.toLowerCase()) ?? null
}

// Articles ----------------------------------------------------------------------------

function cardCategory(category: PublicCategory, all: PublicCategory[]): PublicCardCategory {
  const parent = category.parentSlug ? all.find((c) => c.slug === category.parentSlug) : undefined
  return { slug: category.slug, name: category.name, ...(parent ? { parent: { slug: parent.slug, name: parent.name } } : {}) }
}

function toCard(article: ContentArticle, categories: PublicCategory[], mediaUrls: Map<string, string>): PublicArticleCard {
  const category = categories.find((c) => c.id === article.primaryCategoryId) ?? null
  const featured = article.featuredMediaId ? mediaUrls.get(article.featuredMediaId) : undefined
  const publishedAt = article.publishedAt ?? article.createdAt
  const cover = featured ? null : brandCoverImages(article.coverImagePath, { title: article.title, category: category?.name ?? '', date: coverDate(publishedAt) })
  return {
    key: `cms:${article.id}`,
    slug: article.slug,
    // Promotions live on the Ưu đãi board, which shows their deadline and conditions.
    href: category?.slug === DEAL_CATEGORY_SLUG ? dealPath(article.slug) : articlePath(article.slug),
    title: article.title,
    excerpt: article.excerpt ?? '',
    image: cover ? { ...cover, alt: article.title } : { src: featured ?? article.coverImagePath ?? category?.fallbackImage ?? DEFAULT_ARTICLE_IMAGE, alt: article.title },
    publishedAt,
    category: category ? cardCategory(category, categories) : null,
    isFeatured: article.isFeatured,
    readingMinutes: article.readingMinutes,
    source: 'cms',
  }
}

async function resolveMediaUrls(ctx: HubContext, ids: (string | null | undefined)[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids.filter((id): id is string => Boolean(id)))]
  const paths = await ctx.repository.findPublicMediaPaths(unique)
  return new Map([...paths].map(([id, media]) => [id, ctx.storageBaseUrl + media.storagePath.split('/').map(encodeURIComponent).join('/')]))
}

/** Every published hub article (at most 500), or the ones matching a search. One read serves all lists of a page. */
const loadDbCards = cache(async (search: string): Promise<{ card: PublicArticleCard; id: string; categoryId: string }[]> =>
  safely([], async (ctx) => {
    const result = await ctx.repository.listPublishedArticles({ websiteId: ctx.websiteId, locale: 'vi', search: search || undefined, page: 1, pageSize: 500 })
    const [categories, mediaUrls] = await Promise.all([getAllPublicCategories(), resolveMediaUrls(ctx, result.items.map((a) => a.featuredMediaId))])
    return result.items.map((a) => ({ card: toCard(a, categories, mediaUrls), id: a.id, categoryId: a.primaryCategoryId }))
  }),
)

/** Hub articles (DB) for a category/search, featured then newest first, at most `limit`. */
async function listDbCards(options: { categoryIds?: string[]; search?: string; limit: number; excludeId?: string }): Promise<PublicArticleCard[]> {
  if (options.categoryIds?.length === 0) return []
  const all = await loadDbCards(options.search ? foldVietnamese(options.search) : '')
  return all
    .filter((a) => (options.categoryIds === undefined || options.categoryIds.includes(a.categoryId)) && a.id !== options.excludeId)
    .slice(0, options.limit)
    .map((a) => a.card)
}

export type ArticleListing = { items: PublicArticleCard[]; total: number; page: number; pageCount: number }

/** A category with its children: a parent page lists the whole group. Empty when the slug is unknown. */
async function categoryFamily(slug: string): Promise<PublicCategory[]> {
  return (await getAllPublicCategories()).filter((c) => c.slug === slug || c.parentSlug === slug)
}

/**
 * Listing for /tin-tuc and /tin-tuc/[category]. Up to 500 recent hub
 * articles are merged with the legacy cards and paginated in memory: fine
 * for the launch volume, revisit (DB-side pagination only) past ~500.
 */
export async function listPublicArticles(options: { categorySlug?: string; search?: string; page?: number; pageSize: number }): Promise<ArticleListing> {
  const family = options.categorySlug ? await categoryFamily(options.categorySlug) : null
  const search = options.search?.trim() || undefined
  const [dbCards, legacy, fallback] = await Promise.all([
    listDbCards({ categoryIds: family?.flatMap((c) => c.id ?? []), search, limit: 500 }),
    getLegacyCards(),
    getFallbackCards(),
  ])
  const foldedSearch = search ? foldVietnamese(search) : null
  const legacyMatches = [...fallback, ...legacy].filter(
    (card) =>
      (!family || family.some((c) => c.slug === card.category?.slug)) &&
      (!foldedSearch || foldVietnamese(`${card.title} ${card.excerpt}`).includes(foldedSearch)),
  )
  const all = [...dbCards, ...legacyMatches].sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured) || b.publishedAt.localeCompare(a.publishedAt))
  const pageCount = Math.max(1, Math.ceil(all.length / options.pageSize))
  const page = Math.min(Math.max(1, options.page ?? 1), pageCount)
  return { items: all.slice((page - 1) * options.pageSize, page * options.pageSize), total: all.length, page, pageCount }
}

export type NewsGroup = { slug: string; name: string; items: PublicArticleCard[] }

/**
 * Newest articles of a parent category for a page section, then the same per
 * child that has articles (filter buttons). Reads the cached list every news
 * page shares, so it adds no query. null = no such category or no article.
 */
export async function getCategoryNews(slug: string, limit: number): Promise<{ parent: NewsGroup; children: NewsGroup[] } | null> {
  const [parent, ...children] = await categoryFamily(slug)
  if (!parent) return null
  const { items } = await listPublicArticles({ categorySlug: slug, pageSize: 500 })
  if (items.length === 0) return null
  const newest = [...items].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
  const group = (c: PublicCategory, all: PublicArticleCard[]): NewsGroup => ({ slug: c.slug, name: c.name, items: all.slice(0, limit) })
  return {
    parent: group(parent, newest),
    children: children.map((c) => group(c, newest.filter((a) => a.category?.slug === c.slug))).filter((g) => g.items.length > 0),
  }
}

/** Latest N across hub + legacy, for the homepage block. */
export async function getLatestArticles(limit: number): Promise<PublicArticleCard[]> {
  return (await listPublicArticles({ pageSize: limit })).items
}

async function toPublicAuthor(ctx: HubContext, author: ContentAuthor | null): Promise<PublicAuthor | null> {
  if (!author || author.status !== 'ACTIVE') return null
  const media = author.avatarMediaId ? await resolveMediaUrls(ctx, [author.avatarMediaId]) : new Map<string, string>()
  return {
    slug: author.slug,
    displayName: author.displayName,
    positionTitle: author.positionTitle,
    bio: author.bio,
    expertise: author.expertise,
    sameAs: author.sameAs,
    avatar: author.avatarMediaId ? media.get(author.avatarMediaId) ?? null : null,
  }
}

type SeoRow = {
  title: string
  meta_description: string | null
  og_title: string | null
  og_description: string | null
  og_image_media_id: string | null
  is_indexed: boolean
  is_followed: boolean
  canonical_url: string | null
}

export const getPublicArticle = cache(async (slug: string): Promise<PublicArticleDetail | null> => {
  if (await isDatabaseOffline()) {
    const seed = SEED_ARTICLES.find((a) => a.slug === slug.toLowerCase())
    return seed ? seedDetail(seed) : null
  }
  return getDbArticle(slug)
})

const getDbArticle = async (slug: string): Promise<PublicArticleDetail | null> =>
  safely(null, async (ctx) => {
    const article = await ctx.repository.findPublishedArticleBySlug(ctx.websiteId, 'vi', slug)
    if (!article) return null
    const [categories, seoResult, author, reviewer] = await Promise.all([
      getAllPublicCategories(),
      ctx.db
        .from('seo_metadata')
        .select('title, meta_description, og_title, og_description, og_image_media_id, is_indexed, is_followed, canonical_url')
        .eq('entity_type', 'content_article')
        .eq('entity_id', article.id)
        .eq('locale', 'vi')
        .maybeSingle(),
      article.authorId ? ctx.repository.findAuthorById(article.authorId) : Promise.resolve(null),
      article.reviewerId ? ctx.repository.findAuthorById(article.reviewerId) : Promise.resolve(null),
    ])
    const seo = (seoResult.data as SeoRow | null) ?? null
    const imageBlockMediaIds = article.body.flatMap((block) => (block.type === 'image' && block.mediaId ? [block.mediaId] : block.type === 'gallery' ? block.images.flatMap((image) => (image.mediaId ? [image.mediaId] : [])) : []))
    const [mediaUrls, mediaSizes] = await Promise.all([
      resolveMediaUrls(ctx, [article.featuredMediaId, seo?.og_image_media_id, ...imageBlockMediaIds]),
      loadPublicMediaSizes(ctx.db, imageBlockMediaIds),
    ])
    const card = toCard(article, categories, mediaUrls)
    const autoSeo = articleAutoSeo({ title: article.title, excerpt: article.excerpt, firstParagraphs: bodyLeadParagraphs(article.body) })
    return {
      ...card,
      id: article.id,
      body: article.body,
      toc: buildTableOfContents(article.body),
      modifiedAt: article.contentModifiedAt,
      schemaType: article.schemaType,
      author: await toPublicAuthor(ctx, author),
      reviewer: await toPublicAuthor(ctx, reviewer),
      seo: {
        // Empty "Tiêu đề SEO" (or the raw "<title> | Minh Việt Travel" the
        // editor used to store for it) → cleaned, ≤60 characters, no emoji.
        // Formula in lib/seo/auto-seo.ts: "<title> | Minh Việt Travel" ≤60,
        // description from the excerpt + first paragraphs + homepage domain.
        title: isAutoStoredSeoTitle(seo?.title, article.title) ? autoSeo.title : seo!.title,
        description: seo?.meta_description || autoSeo.description,
        ogTitle: seo?.og_title ?? null,
        ogDescription: seo?.og_description ?? null,
        ogImage: seo?.og_image_media_id ? mediaUrls.get(seo.og_image_media_id) ?? null : null,
        isIndexed: seo?.is_indexed ?? true,
        isFollowed: seo?.is_followed ?? true,
        canonicalUrl: seo?.canonical_url ?? null,
      },
      mediaUrls: Object.fromEntries(mediaUrls),
      mediaSizes,
    }
  })

/** Current slug for a renamed article, so /tin-tuc/[old] can 301. */
export async function findRenamedArticleSlug(oldSlug: string): Promise<string | null> {
  return safely(null, (ctx) => ctx.repository.findSlugRedirect(ctx.websiteId, 'vi', oldSlug))
}

export async function getRelatedArticles(article: PublicArticleDetail, limit = 3): Promise<PublicArticleCard[]> {
  const category = article.category ? await getPublicCategory(article.category.slug) : null
  const sameCategory = await listDbCards({ categoryIds: category?.id ? [category.id] : undefined, limit: limit + 1, excludeId: article.id })
  // A child category with few articles: its sisters come before the general news.
  if (sameCategory.length < limit && category?.parentSlug) {
    const group = await listDbCards({ categoryIds: (await categoryFamily(category.parentSlug)).flatMap((c) => c.id ?? []), limit: limit * 2, excludeId: article.id })
    sameCategory.push(...group.filter((card) => !sameCategory.some((c) => c.key === card.key)))
  }
  if (sameCategory.length >= limit) return sameCategory.slice(0, limit)
  const latest = (await listPublicArticles({ pageSize: limit + 4 })).items.filter(
    (card) => card.key !== article.key && !sameCategory.some((c) => c.key === card.key),
  )
  return [...sameCategory, ...latest].slice(0, limit)
}

/**
 * Articles of one "Chủ đề dịch vụ" for a service-page block (migration 0047):
 * PUBLISHED, published_at <= now, not deleted, not past "Hiển thị đến",
 * this website + 'vi'. Featured first, then newest, then id. Three queries
 * whatever the number of articles (topic, links, articles), anon key, RLS.
 * Empty when 0047 is not applied or nothing matches: the block then hides.
 * Never returns seed/sample cards.
 */
export async function getServiceTopicArticles(topicKey: string, limit: number): Promise<PublicArticleCard[]> {
  return safely([], async (ctx) => {
    const topics = new ServiceTopicRepository(ctx.db)
    const topic = await topics.findActiveTopicByKey(ctx.websiteId, topicKey)
    if (!topic) return []
    const ids = await topics.listArticleIdsForTopic(topic.id)
    const articles = await ctx.repository.listPublishedArticlesByIds(ctx.websiteId, 'vi', ids, Math.max(1, Math.min(limit, 6)))
    if (articles.length === 0) return []
    const [categories, mediaUrls] = await Promise.all([getAllPublicCategories(), resolveMediaUrls(ctx, articles.map((a) => a.featuredMediaId))])
    return articles.map((a) => toCard(a, categories, mediaUrls))
  })
}

/** "Hiển thị đến" of a published article (null = none, or 0047 not applied). */
export async function getArticleExpiresAt(articleId: string): Promise<string | null> {
  if (!/^[0-9a-f-]{36}$/i.test(articleId)) return null
  return safely(null, async (ctx) => (await new ServiceTopicRepository(ctx.db).getArticleServing(articleId))?.expiresAt ?? null)
}

/** For sitemap.ts: every hub article URL + indexable category URLs. Promotions are listed by lib/deals. */
export async function getSitemapContent(): Promise<{ articles: { slug: string; lastModified: string }[]; categories: string[] }> {
  const all = await getAllPublicCategories()
  const categories = all.filter((c) => c.isIndexable && c.slug !== DEAL_CATEGORY_SLUG).map((c) => c.slug)
  const dealCategoryId = all.find((c) => c.slug === DEAL_CATEGORY_SLUG)?.id ?? null
  const articles = await safely([] as { slug: string; lastModified: string }[], async (ctx) => {
    const result = await ctx.repository.listPublishedArticles({ websiteId: ctx.websiteId, locale: 'vi', page: 1, pageSize: 5000 })
    return result.items
      .filter((a) => a.primaryCategoryId !== dealCategoryId)
      .map((a) => ({ slug: a.slug, lastModified: a.contentModifiedAt ?? a.publishedAt ?? a.updatedAt }))
  })
  if (await isDatabaseOffline()) {
    articles.push(...SEED_ARTICLES.map((a) => ({ slug: a.slug, lastModified: new Date(a.publishedAt).toISOString() })))
  }
  return { articles, categories }
}
