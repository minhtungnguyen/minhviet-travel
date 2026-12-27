import type { Metadata } from 'next'
import { shareImage } from '@/lib/media/optimized-image'
import { notFound } from 'next/navigation'
import { GroupTourDetail } from '@/components/group-tours/group-tour-detail'
import { getGroupTour, getGroupTours } from '@/lib/group-tours/repository'
import { GROUP_TOUR_PATHS } from '@/lib/group-tours/derive'
import { SITE_URL } from '@/constants/seo'
import { groupTourAutoSeo, groupTourSeoInput, pickSeo } from '@/lib/seo/auto-seo'
import { TrackViewItem } from '@/components/analytics/track-view-item'
import { TrackProductEngagement } from '@/components/analytics/track-product-engagement'

const MARKET = 'INTERNATIONAL'

export const revalidate = 300
/** Tours added in the admin get a page on first visit, no redeploy needed. */
export const dynamicParams = true

export async function generateStaticParams() {
  const { tours } = await getGroupTours(MARKET)
  return tours.map((tour) => ({ slug: tour.slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const found = await getGroupTour(MARKET, slug)
  if (!found) return { title: 'Không tìm thấy | Minh Việt Travel' }
  const { tour } = found
  // Empty "Tiêu đề/Mô tả SEO" → formula (lib/seo/auto-seo.ts), typed texts kept.
  const { title, description } = pickSeo({ title: tour.seoTitle, description: tour.seoDescription }, groupTourAutoSeo(groupTourSeoInput(tour)))
  const path = `${GROUP_TOUR_PATHS[MARKET]}/${tour.slug}`
  const image = tour.gallery[0]?.src
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: `${SITE_URL}${path}`,
      ...(image ? { images: [{ url: shareImage(image), alt: tour.name }] } : {}),
      locale: 'vi_VN',
      type: 'website',
    },
    twitter: { card: image ? 'summary_large_image' : 'summary', title, description, ...(image ? { images: [shareImage(image)] } : {}) },
  }
}

export default async function InternationalGroupTourDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const found = await getGroupTour(MARKET, slug)
  if (!found) notFound()
  return (
    <>
      <TrackViewItem contentType="group_tour_international" itemId={found.tour.slug} itemName={found.tour.name} itemCategory={found.tour.region} />
      <TrackProductEngagement />
      <GroupTourDetail tour={found.tour} all={found.all} />
    </>
  )
}
