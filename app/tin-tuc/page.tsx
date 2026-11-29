import type { Metadata } from 'next'
import { ArticleListingView } from '@/components/content/article-listing-view'
import { ContentHubHome } from '@/components/content/content-hub-home'
import { getPublicCategories, listPublicArticles } from '@/lib/content/content-public'
import { CONTENT_BASE_PATH, CONTENT_HUB_NAME, CONTENT_PAGE_SIZE } from '@/constants/content'
import { SITE_URL } from '@/constants/seo'

const TITLE = `${CONTENT_HUB_NAME} du lịch | Minh Việt Travel`
const DESCRIPTION =
  'Tin tức Minh Việt Travel và cẩm nang du lịch: kinh nghiệm du lịch Việt Nam và quốc tế, du lịch doanh nghiệp & MICE, vé máy bay, visa và bảo hiểm du lịch.'

const HUB_DESCRIPTION = 'Tin tức Minh Việt Travel, kinh nghiệm du lịch, thủ tục visa, vé máy bay và kiến thức bảo hiểm do đội ngũ Minh Việt biên soạn.'

type SearchParams = Promise<{ q?: string | string[]; trang?: string | string[] }>

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const params = await searchParams
  const isVariant = Boolean(first(params.q)) || Number(first(params.trang) ?? 1) > 1
  return {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical: CONTENT_BASE_PATH },
    // Search results and deep pages: crawl links, don't index the page itself.
    robots: isVariant ? { index: false, follow: true } : undefined,
    openGraph: { title: TITLE, description: DESCRIPTION, url: `${SITE_URL}${CONTENT_BASE_PATH}`, locale: 'vi_VN', type: 'website' },
    twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION },
  }
}

export default async function ContentHubPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams
  const search = first(params.q)?.trim().slice(0, 100) || undefined
  const page = Math.max(1, Number.parseInt(first(params.trang) ?? '1', 10) || 1)
  const crumbs = [{ name: 'Trang chủ', href: '/' }, { name: CONTENT_HUB_NAME }]

  // Front page: newsroom layout. Search and page 2+ use the plain grid.
  if (!search && page === 1) {
    const [categories, all] = await Promise.all([getPublicCategories(), listPublicArticles({ pageSize: 60 })])
    return <ContentHubHome title={CONTENT_HUB_NAME} description={HUB_DESCRIPTION} crumbs={crumbs} categories={categories} articles={all.items} />
  }

  const [categories, listing] = await Promise.all([getPublicCategories(), listPublicArticles({ search, page, pageSize: CONTENT_PAGE_SIZE })])

  return (
    <ArticleListingView
      title={CONTENT_HUB_NAME}
      description={HUB_DESCRIPTION}
      basePath={CONTENT_BASE_PATH}
      crumbs={crumbs}
      categories={categories}
      listing={listing}
      search={search}
    />
  )
}
