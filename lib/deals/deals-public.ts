import 'server-only'
import { loadPublicMediaSizes, type MediaSizes } from '@/lib/content/media-sizes'
import { cache } from 'react'
import { isContentHubOffline, readContentHub, type HubContext } from '@/lib/content/content-public'
import { publicMediaUrl } from '@/lib/media/media-store'
import { SEED_DEALS, type SeedDeal } from '@/lib/deals/deal-seed'
import { SEED_PARTNER_DEALS } from '@/lib/deals/deal-partner-seed'
import { DEAL_CATEGORY_SLUG, DEAL_ZALO_FALLBACK, DEFAULT_DEAL_LANDING, dealPath } from '@/lib/deals/deal-config'
import { compareDeals, dealState, type DealState } from '@/lib/deals/deal-status'
import { buildTableOfContents, type TocEntry } from '@/modules/content/domain/article-content'
import { articleBodySchema, type ArticleBlock } from '@/modules/content/schemas/content.schema'
import { dealLandingSchema, dealSchema, type Deal, type DealLanding } from '@/modules/content/schemas/deal.schema'
import { isAutoStoredSeoTitle } from '@/lib/seo/meta-text'
import { bodyLeadParagraphs, dealAutoSeo, vnDate } from '@/lib/seo/auto-seo'

/**
 * The one seam /uu-dai reads through.
 *
 * Source: published articles of the `uu-dai` category in the Content Hub
 * (content_articles, RLS-gated anon read) with their `deal` JSON, plus the
 * page settings stored on that category (content_categories.landing).
 *
 * When the database is unreachable, or migration 0023 is not applied yet,
 * the page shows the SAMPLE deals of lib/deals/deal-seed.ts, each marked
 * "Nội dung mẫu", so the design can still be reviewed.
 */

/** Who gives the offer: Minh Việt Travel itself, or a partner (brief item 14). */
export type DealSource = 'minhviet' | 'partner'

export type PublicDeal = {
  key: string
  source: DealSource
  id: string
  slug: string
  href: string
  title: string
  excerpt: string
  image: { src: string; alt: string }
  isFeatured: boolean
  publishedAt: string | null
  deal: Deal
  state: DealState
  /** Resolved CTA link: the deal's own link, else the Zalo group, else the booking desk's Zalo. */
  ctaHref: string
  ctaLabel: string
}

export type PublicDealDetail = PublicDeal & {
  body: ArticleBlock[]
  toc: TocEntry[]
  mediaUrls: Record<string, string>
  mediaSizes?: MediaSizes
  seo: { title: string; description: string; isIndexed: boolean }
}

export type DealBoard = {
  landing: DealLanding
  zaloGroupHref: string
  deals: PublicDeal[]
  /** True when the board shows the sample deals because the database is not reachable. */
  usingSamples: boolean
}

type DealRow = {
  id: string
  slug: string
  title: string
  excerpt: string | null
  body?: unknown
  featured_media_id: string | null
  cover_image_path: string | null
  is_featured: boolean
  published_at: string | null
  deal: unknown
}

type CategoryRow = { id: string; landing: unknown }

const LIST_COLUMNS = 'id, slug, title, excerpt, featured_media_id, cover_image_path, is_featured, published_at, deal'

function parseLanding(raw: unknown): DealLanding {
  const parsed = dealLandingSchema.safeParse(raw)
  return parsed.success ? { ...DEFAULT_DEAL_LANDING, ...parsed.data } : DEFAULT_DEAL_LANDING
}

function zaloHref(landing: DealLanding): string {
  return landing.zaloGroupUrl || DEAL_ZALO_FALLBACK
}

function defaultCtaLabel(deal: Deal): string {
  if (deal.ctaLabel) return deal.ctaLabel
  if (deal.partner) return 'Nhận ưu đãi'
  return deal.group === 'nhom-zalo' ? 'Vào nhóm Zalo' : 'Giữ chỗ ngay'
}

function build(
  base: { id: string; slug: string; title: string; excerpt: string; image: { src: string; alt: string }; isFeatured: boolean; publishedAt: string | null },
  deal: Deal,
  groupHref: string,
  now: Date,
): PublicDeal {
  return {
    key: base.id,
    source: deal.partner ? 'partner' : 'minhviet',
    ...base,
    href: dealPath(base.slug),
    deal,
    state: dealState(deal, now),
    ctaHref: deal.ctaHref || groupHref,
    ctaLabel: defaultCtaLabel(deal),
  }
}

function fromSeed(seed: SeedDeal, groupHref: string, now: Date): PublicDeal {
  return build(
    {
      id: `seed-${seed.slug}`,
      slug: seed.slug,
      title: seed.title,
      excerpt: seed.excerpt,
      image: { src: seed.coverImagePath, alt: seed.coverAlt },
      isFeatured: seed.isFeatured,
      publishedAt: null,
    },
    seed.deal,
    groupHref,
    now,
  )
}

async function loadCategory(ctx: HubContext): Promise<CategoryRow | null> {
  const { data, error } = await ctx.db
    .from('content_categories')
    .select('id, landing')
    .eq('website_id', ctx.websiteId)
    .eq('locale', 'vi')
    .ilike('slug', DEAL_CATEGORY_SLUG)
    .is('deleted_at', null)
    .maybeSingle()
  if (error) throw error // e.g. column "landing" missing → migration 0023 not applied
  return (data as CategoryRow | null) ?? null
}

async function mediaUrlMap(ctx: HubContext, ids: (string | null | undefined)[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids.filter((id): id is string => Boolean(id)))]
  if (!unique.length) return new Map()
  const paths = await ctx.repository.findPublicMediaPaths(unique)
  return new Map([...paths].map(([id, media]) => [id, publicMediaUrl(media.storagePath)]))
}

function rowToDeal(row: DealRow, mediaUrls: Map<string, string>, groupHref: string, now: Date): PublicDeal | null {
  const parsed = dealSchema.safeParse(row.deal)
  if (!parsed.success) return null // an article in the category without valid deal data is skipped, never crashes the board
  const image = (row.featured_media_id && mediaUrls.get(row.featured_media_id)) || row.cover_image_path || DEFAULT_DEAL_LANDING.heroImages[0]
  return build(
    {
      id: row.id,
      slug: row.slug,
      title: row.title,
      excerpt: row.excerpt ?? '',
      image: { src: image, alt: row.title },
      isFeatured: row.is_featured,
      publishedAt: row.published_at,
    },
    parsed.data,
    groupHref,
    now,
  )
}

/** Offline fallback: Minh Việt sample deals + sample partner cards. */
const ALL_SAMPLES: SeedDeal[] = [...SEED_DEALS, ...SEED_PARTNER_DEALS]

type DbBoard = { landing: DealLanding; deals: PublicDeal[] } | null

const loadDbBoard = cache(async (): Promise<DbBoard> =>
  readContentHub<DbBoard>(null, async (ctx) => {
    const category = await loadCategory(ctx)
    if (!category) return null
    const landing = parseLanding(category.landing)
    const groupHref = zaloHref(landing)
    const { data, error } = await ctx.db
      .from('content_articles')
      .select(LIST_COLUMNS)
      .eq('website_id', ctx.websiteId)
      .eq('locale', 'vi')
      .eq('primary_category_id', category.id)
      .eq('status', 'PUBLISHED')
      .is('deleted_at', null)
      .not('deal', 'is', null)
      .order('published_at', { ascending: false })
      .limit(300)
    if (error) throw error
    const rows = (data ?? []) as DealRow[]
    const mediaUrls = await mediaUrlMap(ctx, rows.map((r) => r.featured_media_id))
    const now = new Date()
    const deals = rows.map((r) => rowToDeal(r, mediaUrls, groupHref, now)).filter((d): d is PublicDeal => d !== null)
    return { landing, deals }
  }),
)

export const getDealBoard = cache(async (): Promise<DealBoard> => {
  const now = new Date()
  const db = await loadDbBoard()
  if (db) {
    return { landing: db.landing, zaloGroupHref: zaloHref(db.landing), deals: [...db.deals].sort((a, b) => compareDeals(a, b, now)), usingSamples: false }
  }
  const landing = DEFAULT_DEAL_LANDING
  const groupHref = zaloHref(landing)
  return {
    landing,
    zaloGroupHref: groupHref,
    deals: ALL_SAMPLES.map((s) => fromSeed(s, groupHref, now)).sort((a, b) => compareDeals(a, b, now)),
    usingSamples: true,
  }
})

export const getPublicDeal = cache(async (slug: string): Promise<PublicDealDetail | null> => {
  const wanted = slug.toLowerCase()
  const now = new Date()
  const db = await loadDbBoard()

  if (!db) {
    const seed = ALL_SAMPLES.find((s) => s.slug === wanted)
    if (!seed) return null
    const card = fromSeed(seed, zaloHref(DEFAULT_DEAL_LANDING), now)
    return { ...card, body: seed.body, toc: buildTableOfContents(seed.body), mediaUrls: {}, seo: { title: `${seed.title} | Ưu đãi Minh Việt Travel`, description: seed.excerpt, isIndexed: false } }
  }

  const card = db.deals.find((d) => d.slug.toLowerCase() === wanted)
  if (!card) return null
  return readContentHub<PublicDealDetail | null>(null, async (ctx) => {
    const [{ data, error }, seoResult] = await Promise.all([
      ctx.db.from('content_articles').select('body').eq('id', card.id).maybeSingle(),
      ctx.db
        .from('seo_metadata')
        .select('title, meta_description, is_indexed')
        .eq('entity_type', 'content_article')
        .eq('entity_id', card.id)
        .eq('locale', 'vi')
        .maybeSingle(),
    ])
    if (error) throw error
    const parsedBody = articleBodySchema.safeParse((data as { body?: unknown } | null)?.body ?? [])
    const body = parsedBody.success ? parsedBody.data : []
    const imageIds = body.flatMap((block) =>
      block.type === 'image' && block.mediaId ? [block.mediaId] : block.type === 'gallery' ? block.images.flatMap((i) => (i.mediaId ? [i.mediaId] : [])) : [],
    )
    const [mediaUrls, mediaSizes] = await Promise.all([mediaUrlMap(ctx, imageIds), loadPublicMediaSizes(ctx.db, imageIds)])
    const seo = seoResult.data as { title: string; meta_description: string | null; is_indexed: boolean } | null
    const auto = dealAutoSeo({
      title: card.title,
      excerpt: card.excerpt,
      travelPeriod: card.deal.travelPeriod,
      endsOn: vnDate(card.deal.endsAt),
      firstParagraphs: bodyLeadParagraphs(body),
    })
    return {
      ...card,
      body,
      toc: buildTableOfContents(body),
      mediaUrls: Object.fromEntries(mediaUrls),
      mediaSizes,
      seo: {
        // Empty fields → formula (lib/seo/auto-seo.ts); typed texts are kept as they are.
        title: isAutoStoredSeoTitle(seo?.title, card.title) ? auto.title : seo!.title,
        description: seo?.meta_description || auto.description,
        // Sample deals are never indexed, even if someone publishes one by mistake.
        isIndexed: (seo?.is_indexed ?? true) && !card.deal.isSample,
      },
    }
  })
})

/** For sitemap.ts: running and upcoming real deals only (ended or sample ones stay out). */
export async function getDealSitemapEntries(): Promise<{ path: string; lastModified: string | undefined }[]> {
  if (await isContentHubOffline()) return []
  const board = await getDealBoard()
  return board.deals
    .filter((d) => d.state !== 'ended' && !d.deal.isSample)
    .map((d) => ({ path: d.href, lastModified: d.publishedAt ?? undefined }))
}
