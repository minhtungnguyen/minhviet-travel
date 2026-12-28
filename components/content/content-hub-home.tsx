import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, CalendarDays, Newspaper } from 'lucide-react'
import { SiteChrome } from '@/components/site/site-chrome'
import { Breadcrumb, type Crumb } from '@/components/content/breadcrumb'
import { CategoryNav } from '@/components/content/category-nav'
import { ArticleSearchForm } from '@/components/content/search-form'
import { ArticleCard, formatArticleDate } from '@/components/content/article-card'
import { ConsultCta } from '@/components/content/consult-cta'
import { ContentListingJsonLd } from '@/components/seo/content-json-ld'
import { SITE_URL } from '@/constants/seo'
import { CONTENT_BASE_PATH, categoryPath } from '@/constants/content'
import type { PublicArticleCard, PublicCategory } from '@/lib/content/content-public'

const COMPANY_NEWS_SLUG = 'tin-minh-viet'

/**
 * Front page of /tin-tuc, laid out like a newsroom:
 *   1. Tiêu điểm: one lead story + the next headlines.
 *   2. Hoạt động Minh Việt: the company's own news, on its own band so it
 *      never gets buried under evergreen guides.
 *   3. Cẩm nang theo chuyên mục: one block per category that has articles.
 * Category pages, search and page 2+ keep the plain grid
 * (article-listing-view.tsx).
 */
export function ContentHubHome({
  title,
  description,
  crumbs,
  categories,
  articles,
}: {
  title: string
  description: string
  crumbs: Crumb[]
  categories: PublicCategory[]
  articles: PublicArticleCard[]
}) {
  const lead = articles.find((a) => a.isFeatured) ?? articles[0]
  const headlines = articles.filter((a) => a !== lead).slice(0, 4)
  const companyNews = articles.filter((a) => a.category?.slug === COMPANY_NEWS_SLUG).slice(0, 3)
  const guideBlocks = categories
    .filter((c) => c.slug !== COMPANY_NEWS_SLUG)
    .map((category) => ({ category, items: articles.filter((a) => a.category?.slug === category.slug || a.category?.parent?.slug === category.slug).slice(0, 3) }))
    .filter((block) => block.items.length > 0)

  return (
    <SiteChrome>
      <ContentListingJsonLd name={title} description={description} pageUrl={`${SITE_URL}${CONTENT_BASE_PATH}`} crumbs={crumbs} articles={articles.slice(0, 20)} />

      {/* pt-28 lg:pt-48 clears SiteHeader's fixed bar, same as /insurance/kien-thuc. */}
      <section className="border-b border-mv-border-soft bg-mv-mist-blue/40 pb-8 pt-28 lg:pt-48">
        <div className="container-mv">
          <Breadcrumb items={crumbs} />
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <h1 className="text-balance font-display text-3xl font-bold leading-tight text-mv-deep-navy sm:text-4xl">{title}</h1>
              <p className="mt-3 text-pretty text-muted-foreground">{description}</p>
            </div>
            <ArticleSearchForm action={CONTENT_BASE_PATH} />
          </div>
          <div className="mt-7">
            <CategoryNav categories={categories} />
          </div>
        </div>
      </section>

      {lead && (
        <section aria-labelledby="tieu-diem" className="bg-background py-10 lg:py-14">
          <div className="container-mv">
            <SectionHeading id="tieu-diem" title="Tiêu điểm" />
            <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
              <LeadStory article={lead} />
              {headlines.length > 0 && (
                <ol className="flex flex-col divide-y divide-mv-border-soft">
                  {headlines.map((article) => (
                    <li key={article.key} className="py-4 first:pt-0 last:pb-0">
                      <Headline article={article} />
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        </section>
      )}

      {companyNews.length > 0 && (
        <section aria-labelledby="hoat-dong-minh-viet" className="bg-mv-deep-navy py-12 text-white lg:py-16">
          <div className="container-mv">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-white/60">
                  <Newspaper className="size-4" aria-hidden /> Tin tức Minh Việt
                </p>
                <h2 id="hoat-dong-minh-viet" className="mt-2 font-display text-2xl font-bold sm:text-3xl">
                  Hoạt động của Minh Việt Travel
                </h2>
              </div>
              <Link href={categoryPath(COMPANY_NEWS_SLUG)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-white/85 hover:text-white">
                Xem tất cả <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {companyNews.map((article) => (
                <CompanyNewsCard key={article.key} article={article} />
              ))}
            </div>
          </div>
        </section>
      )}

      {guideBlocks.length > 0 && (
        <section aria-labelledby="cam-nang" className="bg-background py-12 lg:py-16">
          <div className="container-mv">
            <SectionHeading id="cam-nang" title="Cẩm nang theo chuyên mục" />
            <div className="grid gap-x-8 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
              {guideBlocks.map(({ category, items }) => (
                <CategoryBlock key={category.slug} category={category} items={items} />
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="bg-mv-mist-blue/40 py-12">
        <div className="container-mv">
          <div className="mx-auto max-w-2xl">
            <ConsultCta />
          </div>
        </div>
      </section>
    </SiteChrome>
  )
}

function SectionHeading({ id, title }: { id: string; title: string }) {
  return (
    <div className="mb-6 flex items-center gap-4">
      <h2 id={id} className="font-display text-2xl font-bold text-mv-deep-navy">
        {title}
      </h2>
      <span className="h-px flex-1 bg-mv-border-soft" aria-hidden />
    </div>
  )
}

function Meta({ article, tone = 'default' }: { article: PublicArticleCard; tone?: 'default' | 'inverse' }) {
  return (
    <p className={tone === 'inverse' ? 'flex flex-wrap items-center gap-x-3 text-xs text-white/65' : 'flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground'}>
      {article.category && (
        <span className={tone === 'inverse' ? 'font-semibold uppercase tracking-wide text-white' : 'font-semibold uppercase tracking-wide text-mv-journey-blue'}>
          {article.category.name}
        </span>
      )}
      <span className="flex items-center gap-1">
        <CalendarDays className="size-3.5" aria-hidden />
        <time dateTime={article.publishedAt}>{formatArticleDate(article.publishedAt)}</time>
      </span>
    </p>
  )
}

function LeadStory({ article }: { article: PublicArticleCard }) {
  return (
    <article className="group">
      <Link href={article.href} className="relative block aspect-[16/9] overflow-hidden rounded-2xl" tabIndex={-1} aria-hidden>
        <Image
          src={article.image.src}
          alt={article.image.alt}
          fill
          priority
          sizes="(min-width: 1024px) 60vw, 100vw"
          className="object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-105"
        />
      </Link>
      <div className="mt-5">
        <Meta article={article} />
        <h3 className="mt-2 text-balance font-display text-2xl font-bold leading-tight text-mv-deep-navy lg:text-[32px]">
          <Link href={article.href} className="transition-colors hover:text-mv-journey-blue">
            {article.title}
          </Link>
        </h3>
        {article.excerpt && <p className="mt-3 line-clamp-3 text-pretty text-muted-foreground">{article.excerpt}</p>}
      </div>
    </article>
  )
}

function Headline({ article }: { article: PublicArticleCard }) {
  return (
    <article className="group grid grid-cols-[112px_1fr] gap-4 sm:grid-cols-[136px_1fr]">
      <Link href={article.href} className="relative block aspect-[4/3] overflow-hidden rounded-xl" tabIndex={-1} aria-hidden>
        <Image src={article.image.src} alt={article.image.alt} fill sizes="136px" className="object-cover transition-transform duration-700 group-hover:scale-105" />
      </Link>
      <div className="min-w-0">
        <Meta article={article} />
        <h3 className="mt-1.5 line-clamp-3 text-pretty font-display text-[15px] font-semibold leading-snug text-foreground">
          <Link href={article.href} className="transition-colors hover:text-mv-journey-blue">
            {article.title}
          </Link>
        </h3>
      </div>
    </article>
  )
}

function CompanyNewsCard({ article }: { article: PublicArticleCard }) {
  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl bg-white/[0.06] ring-1 ring-white/10 transition-colors hover:bg-white/10">
      <Link href={article.href} className="relative block aspect-[16/10] overflow-hidden" tabIndex={-1} aria-hidden>
        <Image src={article.image.src} alt={article.image.alt} fill sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 92vw" className="object-cover transition-transform duration-[1200ms] group-hover:scale-105" />
      </Link>
      <div className="flex flex-1 flex-col p-5">
        <Meta article={article} tone="inverse" />
        <h3 className="mt-2 line-clamp-3 text-pretty font-display text-lg font-semibold leading-snug">
          <Link href={article.href} className="hover:underline">
            {article.title}
          </Link>
        </h3>
        {article.excerpt && <p className="mt-2 line-clamp-2 text-sm text-white/70">{article.excerpt}</p>}
      </div>
    </article>
  )
}

function CategoryBlock({ category, items }: { category: PublicCategory; items: PublicArticleCard[] }) {
  const [first, ...rest] = items
  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-4 border-b-2 border-mv-journey-blue pb-2">
        <h3 className="font-display text-lg font-bold text-mv-deep-navy">
          <Link href={categoryPath(category.slug)} className="hover:text-mv-journey-blue">
            {category.name}
          </Link>
        </h3>
        <Link href={categoryPath(category.slug)} className="inline-flex items-center gap-1 text-sm font-semibold text-mv-journey-blue" aria-label={`Xem chuyên mục ${category.name}`}>
          Xem thêm <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </div>
      {first && <ArticleCard article={first} className="h-auto" />}
      {rest.length > 0 && (
        <ul className="mt-4 flex flex-col gap-3">
          {rest.map((article) => (
            <li key={article.key} className="border-t border-mv-border-soft pt-3">
              <Link href={article.href} className="line-clamp-2 font-medium text-foreground hover:text-mv-journey-blue">
                {article.title}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
