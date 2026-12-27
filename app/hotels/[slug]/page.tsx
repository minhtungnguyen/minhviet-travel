import type { Metadata } from 'next'
import { shareImage } from '@/lib/media/optimized-image'
import { notFound } from 'next/navigation'
import { ShowroomDetail } from '@/components/showroom/showroom-detail'
import { SHOWROOM_CONFIG } from '@/lib/showroom/showroom-config'
import { getShowroom, getShowroomItem } from '@/lib/showroom/showroom-repository'
import { SITE_URL } from '@/constants/seo'
import { pickSeo, showroomAutoSeo, showroomSeoInput } from '@/lib/seo/auto-seo'
import { ShowroomItemJsonLd } from '@/components/seo/page-entity-json-ld'
import { TrackViewItem } from '@/components/analytics/track-view-item'
import { TrackProductEngagement } from '@/components/analytics/track-product-engagement'
import { getPublicProductTags } from '@/lib/product-tags/public'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { HOTEL_SPEC_CMS_KEY } from '@/lib/showroom/hotel-spec-content'

const config = SHOWROOM_CONFIG.HOTEL

export const revalidate = 300
/** New items added in the admin get a page on first visit, no redeploy needed. */
export const dynamicParams = true

export async function generateStaticParams() {
  const { items } = await getShowroom('HOTEL')
  return items.map((item) => ({ slug: item.slug }))
}

type Found = NonNullable<Awaited<ReturnType<typeof getShowroomItem>>>

/** Empty "Tiêu đề/Mô tả SEO" → formula (lib/seo/auto-seo.ts), typed texts kept. */
function itemSeo({ item, area }: Found) {
  return pickSeo({ title: item.seoTitle, description: item.seoDescription }, showroomAutoSeo(showroomSeoInput(item, area?.name)))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const found = await getShowroomItem('HOTEL', slug)
  if (!found) return { title: 'Không tìm thấy | Minh Việt Travel' }
  const { item } = found
  const { title, description } = itemSeo(found)
  const path = `${config.basePath}/${item.slug}`
  const image = item.gallery[0]?.src
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: `${SITE_URL}${path}`,
      ...(image ? { images: [{ url: shareImage(image), alt: item.name }] } : {}),
      locale: 'vi_VN',
      type: 'website',
      siteName: 'Minh Việt Travel',
    },
    twitter: { card: image ? 'summary_large_image' : 'summary', title, description, ...(image ? { images: [shareImage(image)] } : {}) },
  }
}

export default async function HotelDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const [found, tags, hotelContent] = await Promise.all([
    getShowroomItem('HOTEL', slug),
    getPublicProductTags(),
    getCmsPageContent(HOTEL_SPEC_CMS_KEY),
  ])
  if (!found) notFound()
  const seo = itemSeo(found)
  return (
    <>
      <ShowroomItemJsonLd
        kind={found.item.kind}
        path={`${config.basePath}/${found.item.slug}`}
        sectionName={config.label}
        sectionPath={config.basePath}
        name={found.item.name}
        title={seo.title}
        description={seo.description}
        images={found.item.gallery.map((g) => g.src)}
        propertyType={found.item.propertyType}
        starRating={found.item.starBasis === 'UNVERIFIED' ? null : found.item.starRating}
        address={found.item.location.address}
        areaName={found.area?.name}
        departure={found.item.location.departure}
        amenities={found.item.amenities}
      />
      <TrackViewItem contentType="hotel" itemId={found.item.slug} itemName={found.item.name} />
      <TrackProductEngagement />
      <ShowroomDetail config={config} item={found.item} area={found.area} related={found.related} tags={tags} hotelContent={hotelContent} />
    </>
  )
}
