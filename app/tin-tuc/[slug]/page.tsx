import type { Metadata } from 'next'
import { shareImage } from '@/lib/media/optimized-image'
import Image from 'next/image'
import Link from 'next/link'
import { notFound, permanentRedirect } from 'next/navigation'
import { CalendarDays, Clock, Hourglass, RefreshCw } from 'lucide-react'
import { SiteChrome } from '@/components/site/site-chrome'
import { Breadcrumb, type Crumb } from '@/components/content/breadcrumb'
import { ArticleListingView } from '@/components/content/article-listing-view'
import { ArticleBody, TableOfContents } from '@/components/content/article-body'
import { PromoSlot } from '@/components/promo/promo-slot'
import { ArticleCard, formatArticleDate } from '@/components/content/article-card'
import { ArticleTours } from '@/components/content/article-tours'
import { AuthorBox } from '@/components/content/author-box'
import { ConsultCta } from '@/components/content/consult-cta'
import { ContentArticleJsonLd } from '@/components/seo/content-json-ld'
import {
  findRenamedArticleSlug,
  getArticleExpiresAt,
  getPublicArticle,
  getAllPublicCategories,
  getPublicCategory,
  getRelatedArticles,
  listPublicArticles,
  type PublicArticleDetail,
} from '@/lib/content/content-public'
import { CONTENT_BASE_PATH, CONTENT_HUB_NAME, CONTENT_PAGE_SIZE, articlePath, categoryPath } from '@/constants/content'
import { SITE_URL } from '@/constants/seo'
import { PageComments } from '@/components/comments/page-comments'
import { PageShare } from '@/components/comments/page-share'
import { DEALS_BASE_PATH, DEAL_CATEGORY_SLUG, dealPath } from '@/lib/deals/deal-config'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { SERVICE_TOPIC_BLOCK_CMS_KEY } from '@/lib/content/service-topic-block-content'
import { isWithinDisplayWindow } from '@/modules/content/domain/service-topics'
import { composeMetaDescription, composeSeoTitle } from '@/lib/seo/meta-text'

/**
 * One segment, two kinds of page (CONTENT-HUB-AUDIT.md §6.2 option A):
 * a category slug renders the category listing, anything else is looked up
 * as an article. The database forbids an article slug equal to a category
 * slug, so the two can never collide. Unknown slug → old-slug 301 → 404.
 */

type Params = Promise<{ slug: string }>
type SearchParams = Promise<{ q?: string | string[]; trang?: string | string[] }>

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

function articleCrumbs(article: PublicArticleDetail): Crumb[] {
  return [
    { name: 'Trang chủ', href: '/' },
    { name: CONTENT_HUB_NAME, href: CONTENT_BASE_PATH },
    ...(article.category?.parent ? [{ name: article.category.parent.name, href: categoryPath(article.category.parent.slug) }] : []),
    ...(article.category ? [{ name: article.category.name, href: categoryPath(article.category.slug) }] : []),
    { name: article.title },
  ]
}

export async function generateMetadata({ params, searchParams }: { params: Params; searchParams: SearchParams }): Promise<Metadata> {
  const { slug } = await params
  const category = await getPublicCategory(slug)
  if (category) {
    const query = await searchParams
    const isVariant = Boolean(first(query.q)) || Number(first(query.trang) ?? 1) > 1
    const title = composeSeoTitle(category.name, { qualifiers: ['Tin tức'] })
    // Empty category description → a sentence from its own name + the homepage domain.
    const description = composeMetaDescription([category.description || `Bài viết chuyên mục ${category.name}: kinh nghiệm, tin mới và ưu đãi du lịch.`])
    const path = categoryPath(category.slug)
    return {
      title,
      description,
      alternates: { canonical: path },
      // Thin categories stay out of the index until they have enough articles.
      robots: !category.isIndexable || isVariant ? { index: false, follow: true } : undefined,
      openGraph: { title, description, url: `${SITE_URL}${path}`, locale: 'vi_VN', type: 'website' },
    }
  }

  const article = await getPublicArticle(slug)
  if (!article) return { title: 'Không tìm thấy bài viết | Minh Việt Travel', robots: { index: false, follow: true } }
  const path = articlePath(article.slug)
  const image = article.seo.ogImage ?? article.image.share ?? article.image.src
  return {
    title: article.seo.title,
    description: article.seo.description,
    alternates: { canonical: article.seo.canonicalUrl ?? path },
    robots: { index: article.seo.isIndexed, follow: article.seo.isFollowed },
    openGraph: {
      title: article.seo.ogTitle ?? article.seo.title,
      description: article.seo.ogDescription ?? article.seo.description,
      url: `${SITE_URL}${path}`,
      locale: 'vi_VN',
      type: 'article',
      publishedTime: article.publishedAt,
      modifiedTime: article.modifiedAt ?? undefined,
      section: article.category?.name,
      images: [{ url: shareImage(image), alt: article.image.alt }],
    },
    twitter: {
      card: 'summary_large_image',
      title: article.seo.ogTitle ?? article.seo.title,
      description: article.seo.ogDescription ?? article.seo.description,
      images: [shareImage(image)],
    },
  }
}

export default async function ContentSlugPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const { slug } = await params
  const category = await getPublicCategory(slug)

  // Promotions have their own board with deadlines and conditions.
  if (category?.slug === DEAL_CATEGORY_SLUG) permanentRedirect(DEALS_BASE_PATH)

  if (category) {
    const query = await searchParams
    const search = first(query.q)?.trim().slice(0, 100) || undefined
    const page = Math.max(1, Number.parseInt(first(query.trang) ?? '1', 10) || 1)
    const [allCategories, listing] = await Promise.all([
      getAllPublicCategories(),
      listPublicArticles({ categorySlug: category.slug, search, page, pageSize: CONTENT_PAGE_SIZE }),
    ])
    const top = category.parentSlug ? allCategories.find((c) => c.slug === category.parentSlug) ?? category : category
    const parentCrumb = top === category ? [] : [{ name: top.name, href: categoryPath(top.slug) }]
    return (
      <ArticleListingView
        title={category.name}
        description={category.description}
        basePath={categoryPath(category.slug)}
        crumbs={[{ name: 'Trang chủ', href: '/' }, { name: CONTENT_HUB_NAME, href: CONTENT_BASE_PATH }, ...parentCrumb, { name: category.name }]}
        categories={allCategories.filter((c) => c.parentSlug === null)}
        activeCategorySlug={top.slug}
        subCategories={{ parent: top, items: allCategories.filter((c) => c.parentSlug === top.slug && (c.articleCount > 0 || c.slug === category.slug)), activeSlug: category.slug }}
        listing={listing}
        search={search}
      />
    )
  }

  const article = await getPublicArticle(slug)
  if (!article) {
    const renamedTo = await findRenamedArticleSlug(slug)
    if (renamedTo && renamedTo !== slug) permanentRedirect(articlePath(renamedTo))
    notFound()
  }
  if (article.category?.slug === DEAL_CATEGORY_SLUG) permanentRedirect(dealPath(article.slug))
  if (article.slug !== slug) permanentRedirect(articlePath(article.slug)) // case-insensitive match → canonical case

  const pageUrl = `${SITE_URL}${articlePath(article.slug)}`
  const crumbs = articleCrumbs(article)
  const related = await getRelatedArticles(article, 3)
  // "Hiển thị đến" (migration 0047): past it, say so instead of presenting old facts as current.
  const expiresAt = await getArticleExpiresAt(article.id)
  const expired = expiresAt !== null && !isWithinDisplayWindow(expiresAt)
  const expiredText = expired ? (await getCmsPageContent(SERVICE_TOPIC_BLOCK_CMS_KEY)).expiredNotice.text.replace('{date}', formatArticleDate(expiresAt)) : null

  return (
    <SiteChrome>
      <ContentArticleJsonLd article={article} pageUrl={pageUrl} crumbs={crumbs} />

      <section className="border-b border-mv-border-soft bg-mv-mist-blue/40 pb-10 pt-28 lg:pb-12 lg:pt-48">
        <div className="container-mv max-w-6xl">
          <div className="max-w-3xl">
            <Breadcrumb items={crumbs} />
            {article.category && (
              <Link href={categoryPath(article.category.slug)} className="text-xs font-semibold uppercase tracking-wide text-mv-journey-blue hover:underline">
                {article.category.name}
              </Link>
            )}
            <h1 className="mt-2 text-balance font-display text-3xl font-bold leading-tight text-mv-deep-navy sm:text-4xl">{article.title}</h1>
            {article.excerpt && <p className="mt-4 text-pretty text-lg text-muted-foreground">{article.excerpt}</p>}
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
              {article.author && <span className="font-semibold text-foreground">{article.author.displayName}</span>}
              <span className="flex items-center gap-1.5">
                <CalendarDays className="size-4 text-mv-journey-blue" aria-hidden />
                <time dateTime={article.publishedAt}>{formatArticleDate(article.publishedAt)}</time>
              </span>
              {article.modifiedAt && (
                <span className="flex items-center gap-1.5">
                  <RefreshCw className="size-4 text-mv-journey-blue" aria-hidden />
                  Cập nhật <time dateTime={article.modifiedAt}>{formatArticleDate(article.modifiedAt)}</time>
                </span>
              )}
              {article.readingMinutes && (
                <span className="flex items-center gap-1.5">
                  <Clock className="size-4 text-mv-journey-blue" aria-hidden />
                  {article.readingMinutes} phút đọc
                </span>
              )}
            </div>
            <PageShare path={articlePath(article.slug)} title={article.title} text={article.excerpt ?? undefined} className="mt-5" />
          </div>
        </div>
      </section>

      <section className="bg-background py-10 lg:py-14">
        <div className="container-mv grid max-w-6xl gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
          <article className="min-w-0">
            {expiredText && (
              <p role="note" className="mb-6 flex gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm leading-relaxed text-amber-950">
                <Hourglass className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>{expiredText}</span>
              </p>
            )}
            <div className="relative mb-8 aspect-[16/9] overflow-hidden rounded-2xl">
              <Image src={article.image.src} alt={article.image.alt} fill priority sizes="(min-width: 1024px) 760px, 100vw" className="object-cover" />
            </div>
            <div className="mb-8 lg:hidden">
              <TableOfContents entries={article.toc} />
            </div>
            <ArticleBody blocks={article.body} toc={article.toc} mediaUrls={article.mediaUrls} mediaSizes={article.mediaSizes} />
            <PromoSlot placement="ARTICLE_INLINE" bare className="my-8" />
            <AuthorBox author={article.author} reviewer={article.reviewer} />
            <PageShare path={articlePath(article.slug)} title={article.title} text={article.excerpt ?? undefined} tone="soft" className="mt-6" />
            <div className="mt-10">
              <PageComments path={articlePath(article.slug)} title={article.title} />
            </div>
            <div className="mt-8 lg:hidden">
              <ConsultCta />
            </div>
          </article>
          <aside className="hidden lg:block">
            <div className="sticky top-52 flex flex-col gap-6">
              <TableOfContents entries={article.toc} />
              <ConsultCta />
              <PromoSlot placement="NEWS_SIDEBAR" bare />
            </div>
          </aside>
        </div>
      </section>

      <ArticleTours article={article} />

      {related.length > 0 && (
        <section className="border-t border-border bg-mv-mist-blue/30 py-12 lg:py-16">
          <div className="container-mv">
            <h2 className="font-display text-2xl font-bold text-mv-deep-navy">Bài viết liên quan</h2>
            <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((card) => (
                <ArticleCard key={card.key} article={card} />
              ))}
            </div>
          </div>
        </section>
      )}
    </SiteChrome>
  )
}
