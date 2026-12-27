import {
  SITE_URL,
  ORGANIZATION_SAME_AS,
  ORGANIZATION_NAME,
  ORGANIZATION_LOGO,
  ORGANIZATION_PHONE,
} from '@/constants/seo'
import {
  FLIGHT_BOOKING_SITE,
  flightServiceSeo,
} from '@/lib/flight/flight-service-content'
import type { PublicFaqGroup } from '@/lib/faq/public-faq'
import { jsonLdText } from '@/lib/seo/json-ld-text'

/**
 * Structured data for the /ve-may-bay service page: the agency (with its
 * real street address), the flight-ticket Service it offers (pointing at
 * minhvietbooking.com, where booking happens), breadcrumbs, and FAQPage
 * built from the exact Q&A text rendered on the page.
 */
export function FlightServiceJsonLd({ faqGroups }: { faqGroups: PublicFaqGroup[] }) {
  const pageUrl = `${SITE_URL}${flightServiceSeo.canonicalPath}`

  const organization = {
    '@type': 'TravelAgency',
    '@id': `${SITE_URL}/#organization`,
    name: ORGANIZATION_NAME,
    alternateName: ['Minh Việt Travel', 'Phòng vé Minh Việt'],
    url: SITE_URL,
    logo: `${SITE_URL}${ORGANIZATION_LOGO}`,
    telephone: ORGANIZATION_PHONE,
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Tầng 3, Tòa nhà VCCI Duyên Hải Bắc Bộ, Số 464 Lạch Tray',
      addressLocality: 'Gia Viên, Hải Phòng',
      addressRegion: 'Hải Phòng',
      addressCountry: 'VN',
    },
    sameAs: [...ORGANIZATION_SAME_AS, FLIGHT_BOOKING_SITE],
  }

  const service = {
    '@type': 'Service',
    '@id': `${pageUrl}#service`,
    name: 'Đặt vé máy bay nội địa và quốc tế',
    serviceType: 'Đại lý bán vé máy bay',
    provider: { '@id': `${SITE_URL}/#organization` },
    areaServed: { '@type': 'Country', name: 'Việt Nam' },
    url: pageUrl,
    availableChannel: [
      {
        '@type': 'ServiceChannel',
        name: 'Website đặt vé minhvietbooking.com',
        serviceUrl: FLIGHT_BOOKING_SITE,
      },
      {
        '@type': 'ServiceChannel',
        name: 'Tổng đài Phòng vé Minh Việt',
        servicePhone: { '@type': 'ContactPoint', telephone: ORGANIZATION_PHONE, contactType: 'customer service' },
      },
    ],
  }

  const webPage = {
    '@type': 'WebPage',
    '@id': pageUrl,
    url: pageUrl,
    name: flightServiceSeo.title,
    description: flightServiceSeo.description,
    inLanguage: 'vi-VN',
    about: { '@id': `${pageUrl}#service` },
    primaryImageOfPage: `${SITE_URL}${flightServiceSeo.ogImage}`,
  }

  const breadcrumbList = {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: 'Vé máy bay', item: pageUrl },
    ],
  }

  const faqPage = {
    '@type': 'FAQPage',
    '@id': `${pageUrl}#hoi-dap`,
    mainEntity: faqGroups.flatMap((group) => group.items).map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: { '@type': 'Answer', text: faq.answer },
    })),
  }

  const graph = {
    '@context': 'https://schema.org',
    '@graph': [organization, service, webPage, breadcrumbList, faqPage],
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: jsonLdText(graph) }}
    />
  )
}
