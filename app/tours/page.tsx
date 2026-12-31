import type { Metadata } from 'next'
import { shareImage } from '@/lib/media/optimized-image'
import { SiteChrome } from '@/components/site/site-chrome'
import { PromoSlot } from '@/components/promo/promo-slot'
import { BrandFinalCta } from '@/components/mv/brand-final-cta'
import {
  ToursHubCompare,
  ToursHubGroups,
  ToursHubHero,
  ToursHubTopics,
  ToursHubUpcoming,
  type MarketStats,
} from '@/components/tours-hub/tours-hub-sections'
import { GROUP_TOUR_CMS_KEY } from '@/components/group-tours/group-tour-pages'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { getGroupTours } from '@/lib/group-tours/repository'
import { formatDate, GROUP_TOUR_PATHS, hasDates, sortTours, todayInVietnam, toCardModel } from '@/lib/group-tours/derive'
import type { GroupTourMarket } from '@/modules/group-tours/schemas/group-tour.schema'
import { SITE_URL } from '@/constants/seo'

/** Re-read tours every 5 minutes so the counts and dates follow /admin/tour-ghep. */
export const revalidate = 300

const PATH = '/tours'

/** Content: Admin → Nội dung trang → "Tour (cổng chọn loại tour)", key `tours`. */
export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getCmsPageContent('tours')
  return {
    title: seo.title,
    description: seo.description,
    alternates: { canonical: PATH },
    openGraph: {
      title: seo.title,
      description: seo.description,
      url: `${SITE_URL}${PATH}`,
      locale: 'vi_VN',
      type: 'website',
      images: [{ url: shareImage(seo.ogImage) }],
    },
  }
}

/** Count, nearest date and the soonest cards of one market, from the real tour ghép data. */
async function marketStats(market: GroupTourMarket, limit: number): Promise<MarketStats> {
  const [data, pageContent] = await Promise.all([getGroupTours(market), getCmsPageContent(GROUP_TOUR_CMS_KEY[market])])
  const today = todayInVietnam()
  const open = data.tours.map((t) => toCardModel(t, today, pageContent.gifts, pageContent.pickup, pageContent.quote.ask.label)).filter(hasDates)
  const soonest = sortTours(open, 'khoi-hanh')
  const first = soonest[0]
  const nextIso = [first?.departures[0]?.date, first?.recurrence?.next].filter((d): d is string => Boolean(d)).sort()[0]
  return { count: open.length, next: nextIso ? formatDate(nextIso).dmy : undefined, cards: soonest.slice(0, limit) }
}

/**
 * /tours = cổng chọn loại tour (work order 13/12 mục I, owner 20/12/2026):
 * tour ghép quốc tế, tour ghép trong nước (lịch cố định, dữ liệu thật) và
 * tour đoàn thiết kế riêng (không lịch cố định, chủ đề bên trong).
 */
export default async function ToursHubPage() {
  const c = await getCmsPageContent('tours')
  const [international, domestic] = await Promise.all([
    marketStats('INTERNATIONAL', c.upcoming.limit),
    marketStats('DOMESTIC', c.upcoming.limit),
  ])
  return (
    <SiteChrome>
      <ToursHubHero hero={c.hero} />
      <PromoSlot placement="SERVICE_TOP" path={PATH} />
      <ToursHubGroups content={c.groups} international={international} domestic={domestic} />
      <ToursHubTopics content={c.topics} />
      <ToursHubUpcoming
        content={c.upcoming}
        international={international}
        domestic={domestic}
        paths={{ international: GROUP_TOUR_PATHS.INTERNATIONAL, domestic: GROUP_TOUR_PATHS.DOMESTIC }}
      />
      <ToursHubCompare content={c.compare} />
      <BrandFinalCta
        eyebrow={c.finalCta.eyebrow}
        title={c.finalCta.title}
        description={c.finalCta.description}
        image={c.finalCta.image}
        primaryCta={c.finalCta.primaryCta}
        hotlineLabel={c.finalCta.hotlineLabel}
      />
    </SiteChrome>
  )
}
