import type { Metadata } from 'next'
import { PromoSlot } from '@/components/promo/promo-slot'
import { SiteChrome } from '@/components/site/site-chrome'
import { FlightServiceJsonLd } from '@/components/seo/flight-service-json-ld'
import { SITE_URL } from '@/constants/seo'
import { flightFaqGroups, flightServiceSeo } from '@/lib/flight/flight-service-content'
import { getPublicFaqGroups } from '@/lib/faq/public-faq'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { ServiceTopicArticles } from '@/components/content/service-topic-articles'
import {
  FlightServiceChannels,
  FlightServiceDestinations,
  FlightServiceFaq,
  FlightServiceFinalCta,
  FlightServiceGroups,
  FlightServiceHero,
  FlightServiceHighlights,
  FlightServiceHowItWorks,
} from '@/components/flight-service/flight-service-sections'

export const metadata: Metadata = {
  title: flightServiceSeo.title,
  description: flightServiceSeo.description,
  alternates: { canonical: flightServiceSeo.canonicalPath },
  openGraph: {
    title: flightServiceSeo.title,
    description: flightServiceSeo.description,
    url: `${SITE_URL}${flightServiceSeo.canonicalPath}`,
    locale: 'vi_VN',
    type: 'website',
    images: [{ url: flightServiceSeo.ogImage }],
  },
  twitter: {
    card: 'summary_large_image',
    title: flightServiceSeo.title,
    description: flightServiceSeo.description,
    images: [flightServiceSeo.ogImage],
  },
}

/** Re-read the CMS Hỏi đáp at most every 5 minutes; Admin saves also revalidate this path immediately. */
export const revalidate = 300

/**
 * Vé máy bay service page. Minh Việt sells tickets on its own booking site,
 * minhvietbooking.com, so this page introduces the service, answers
 * questions (SEO) and sends every search/booking intent there. The old
 * mock search/booking routes under /ve-may-bay/* are redirected in
 * next.config.mjs. Hỏi đáp is editable in Admin → Hỏi đáp (faqs table).
 * See docs/flight/VE-MAY-BAY-SERVICE-PAGE.md.
 */
export default async function FlightServicePage() {
  // CMS first (Admin → Hỏi đáp); the copy in code is the fallback.
  const [faqGroups, content] = await Promise.all([
    getPublicFaqGroups('ve-may-bay').then((groups) => groups ?? flightFaqGroups),
    // Hero images: Admin → Nội dung trang → "Vé máy bay"; the code seed is the fallback.
    getCmsPageContent('ve-may-bay'),
  ])

  return (
    <SiteChrome>
      <FlightServiceJsonLd faqGroups={faqGroups} />
      <FlightServiceHero content={content} />
      <PromoSlot placement="SERVICE_TOP" path="/ve-may-bay" />
      <FlightServiceHighlights />
      <FlightServiceChannels />
      <FlightServiceDestinations />
      <FlightServiceHowItWorks />
      <FlightServiceGroups />
      {/* Bài có chủ đề "Vé máy bay" (Admin → Tin tức); tự ẩn khi không có bài. */}
      <ServiceTopicArticles path="/ve-may-bay" />
      <FlightServiceFaq groups={faqGroups} />
      <FlightServiceFinalCta />
    </SiteChrome>
  )
}
