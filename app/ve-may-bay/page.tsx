import type { Metadata } from 'next'
import { SiteChrome } from '@/components/site/site-chrome'
import { FlightServiceJsonLd } from '@/components/seo/flight-service-json-ld'
import { SITE_URL } from '@/constants/seo'
import { flightServiceSeo } from '@/lib/flight/flight-service-content'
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

/**
 * Vé máy bay service page. Minh Việt sells tickets on its own booking site,
 * minhvietbooking.com, so this page introduces the service, answers
 * questions (SEO) and sends every search/booking intent there. The old
 * mock search/booking routes under /ve-may-bay/* are redirected in
 * next.config.mjs. See docs/flight/VE-MAY-BAY-SERVICE-PAGE.md.
 */
export default function FlightServicePage() {
  return (
    <SiteChrome>
      <FlightServiceJsonLd />
      <FlightServiceHero />
      <FlightServiceHighlights />
      <FlightServiceChannels />
      <FlightServiceDestinations />
      <FlightServiceHowItWorks />
      <FlightServiceGroups />
      <FlightServiceFaq />
      <FlightServiceFinalCta />
    </SiteChrome>
  )
}
