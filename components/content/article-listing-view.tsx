import { SiteChrome } from '@/components/site/site-chrome'
import { Breadcrumb, type Crumb } from '@/components/content/breadcrumb'
import { CategoryNav, SubCategoryNav } from '@/components/content/category-nav'
import { ArticleSearchForm } from '@/components/content/search-form'
import { ArticleCard, FeaturedArticleCard } from '@/components/content/article-card'
import { ArticlePagination } from '@/components/content/pagination'
import { ConsultCta } from '@/components/content/consult-cta'
import { ContentListingJsonLd } from '@/components/seo/content-json-ld'
import { SITE_URL } from '@/constants/seo'
import type { ArticleListing, PublicCategory } from '@/lib/content/content-public'
import { MascotArt } from '@/components/mascot/mascot-art'

/** Shared layout of /tin-tuc and /tin-tuc/[category]. */
export function ArticleListingView({
  title,
  description,
  basePath,
  crumbs,
  categories,
  activeCategorySlug,
  subCategories,
  listing,
  search,
}: {
  title: string
  description: string
  basePath: string
  crumbs: Crumb[]
  categories: PublicCategory[]
  activeCategorySlug?: string
  /** Second row of chips on a category that has children. */
  subCategories?: { parent: PublicCategory; items: PublicCategory[]; activeSlug: string }
  listing: ArticleListing
  search?: string
}) {
  const showFeatured = !search && listing.page === 1 && listing.items.length >= 4
  const [featured, ...rest] = listing.items
  const gridItems = showFeatured ? rest : listing.items

  return (
    <SiteChrome>
      <ContentListingJsonLd name={title} description={description} pageUrl={`${SITE_URL}${basePath}`} crumbs={crumbs} articles={listing.items} />

      {/* pt-28 lg:pt-48 clears SiteHeader's fixed bar, same as /insurance/kien-thuc. */}
      <section className="border-b border-mv-border-soft bg-mv-mist-blue/40 pb-10 pt-28 lg:pb-12 lg:pt-48">
        <div className="container-mv">
          <Breadcrumb items={crumbs} />
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <h1 className="text-balance font-display text-3xl font-bold leading-tight text-mv-deep-navy sm:text-4xl">{title}</h1>
              <p className="mt-3 text-pretty text-muted-foreground">{description}</p>
            </div>
            <ArticleSearchForm action={basePath} defaultValue={search} />
          </div>
          <div className="mt-8">
            <CategoryNav categories={categories} activeSlug={activeCategorySlug} />
            {subCategories && subCategories.items.length > 0 && <SubCategoryNav {...subCategories} />}
          </div>
        </div>
      </section>

      <section className="bg-background py-12 lg:py-16">
        <div className="container-mv">
          {search && (
            <p className="mb-6 text-sm text-muted-foreground">
              {listing.total} kết quả cho “<span className="font-semibold text-foreground">{search}</span>”
            </p>
          )}

          {listing.items.length === 0 ? (
            <div className="mx-auto max-w-xl rounded-2xl border border-dashed border-mv-border-soft p-10 text-center">
              <MascotArt variant="emptyList" className="mb-4" />
              <p className="font-display text-xl font-bold text-mv-deep-navy">
                {search ? 'Chưa tìm thấy bài viết phù hợp' : 'Chuyên mục đang được biên tập'}
              </p>
              <p className="mt-2 text-muted-foreground">
                {search
                  ? 'Hãy thử từ khoá khác, hoặc liên hệ để chuyên viên tư vấn trực tiếp.'
                  : 'Bài viết đầu tiên của chuyên mục này sẽ sớm được đăng. Trong lúc chờ, chuyên viên Minh Việt Travel luôn sẵn sàng tư vấn.'}
              </p>
              <div className="mx-auto mt-6 max-w-sm text-left">
                <ConsultCta compact />
              </div>
            </div>
          ) : (
            <>
              {showFeatured && featured && (
                <div className="mb-10">
                  <FeaturedArticleCard article={featured} />
                </div>
              )}
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {gridItems.map((article, index) => (
                  <ArticleCard key={article.key} article={article} priority={!showFeatured && index < 3} />
                ))}
              </div>
              <ArticlePagination basePath={basePath} page={listing.page} pageCount={listing.pageCount} search={search} />
            </>
          )}
        </div>
      </section>
    </SiteChrome>
  )
}
