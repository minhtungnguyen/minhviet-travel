import { SITE_URL, ORGANIZATION_BRAND_NAME } from '@/constants/seo'
import { getSiteInfo } from '@/lib/site-info/get-site-info'
import { buildTravelAgencySchema, travelAgencyRef } from '@/lib/seo/organization-schema'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { directoryProfileUrls } from '@/lib/about/media-mentions'
import { getHomepageTourCards } from '@/lib/group-tours/homepage-tours'
import type { FlightAirport, FlightDetail, FlightHomeContent } from '@/types/flight'
import type { InsuranceArticle, InsuranceLandingContent } from '@/types/insurance'
import { jsonLdText } from '@/lib/seo/json-ld-text'

/**
 * Homepage tour list for search engines: exactly the tour ghép cards shown
 * on the page (`homepageTourCards`), each pointing to its own detail page,
 * which carries the full price and dates. The business and the website are
 * described once for every page by `SiteJsonLd`.
 */
export async function HomepageJsonLd() {
  const tours = (await Promise.all([getHomepageTourCards('INTERNATIONAL'), getHomepageTourCards('DOMESTIC')])).flat()
  if (tours.length === 0) return null
  const graph = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    '@id': `${SITE_URL}/#tour-ghep`,
    name: 'Tour ghép đang nhận khách',
    numberOfItems: tours.length,
    itemListElement: tours.map((tour, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      url: `${SITE_URL}${tour.href}`,
      name: tour.name,
    })),
  }
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(graph) }} />
}

/**
 * Structured data for /ve-may-bay (EPIC-001 §6). Unlike the homepage's
 * `@graph`, this page's brief explicitly requires FAQPage + SearchAction +
 * BreadcrumbList in addition to Organization/WebSite, so all five are
 * emitted here rather than deferred like MICE's FAQ schema was.
 */
export async function FlightHomeJsonLd({ content }: { content: FlightHomeContent }) {
  const site = await getSiteInfo()
  const { seo, faqs } = content
  const canonicalUrl = `${SITE_URL}${seo.canonicalPath}`

  const organization = buildTravelAgencySchema(site)

  const website = {
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    url: SITE_URL,
    name: ORGANIZATION_BRAND_NAME,
    publisher: travelAgencyRef(),
    potentialAction: {
      '@type': 'SearchAction',
      /**
       * Points at the real Search Results route (EPIC-002,
       * `/ve-may-bay/tim-kiem`) — NOT `/ve-may-bay/{from}/{to}`, which is
       * reserved for the future SEO Landing Engine (EPIC-008) and must
       * stay a canonical indexable URL, not a search action target. `from`/
       * `to` here are IATA codes, matching `lib/flight/flight-search-url.ts`.
       */
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${SITE_URL}/ve-may-bay/tim-kiem?from={from}&to={to}&departureDate={departureDate}`,
      },
      'query-input': ['required name=from', 'required name=to', 'required name=departureDate'],
    },
  }

  const breadcrumbList = {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: 'Vé máy bay', item: canonicalUrl },
    ],
  }

  const faqPage = {
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: { '@type': 'Answer', text: faq.answer },
    })),
  }

  const graph = {
    '@context': 'https://schema.org',
    '@graph': [organization, website, breadcrumbList, faqPage],
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: jsonLdText(graph) }}
    />
  )
}

/**
 * Structured data for `/ve-may-bay/tim-kiem` (EPIC-002 §6: "Schema
 * SearchResultsPage" + Breadcrumb). `SearchResultsPage` is a schema.org
 * `WebPage` subtype — there's no dedicated flight-offer schema in the
 * vocabulary, so `resultCount` is carried via `mainEntity.numberOfItems`
 * on a generic `ItemList` rather than inventing one. `pageUrl` is the
 * actual `/ve-may-bay/tim-kiem?from=..&to=..` URL for this search — NOT
 * `origin.slug`/`destination.slug`, which belong to the separate, reserved
 * SEO Landing route (EPIC-008) this page must not claim to be.
 */
export function FlightSearchResultsJsonLd({
  origin,
  destination,
  resultCount,
  pageUrl,
}: {
  origin: FlightAirport
  destination: FlightAirport
  resultCount: number
  pageUrl: string
}) {
  const breadcrumbList = {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: 'Vé máy bay', item: `${SITE_URL}/ve-may-bay` },
      {
        '@type': 'ListItem',
        position: 3,
        name: `${origin.city} → ${destination.city}`,
        item: pageUrl,
      },
    ],
  }

  const searchResultsPage = {
    '@type': 'SearchResultsPage',
    '@id': `${pageUrl}#search-results`,
    url: pageUrl,
    name: `Vé máy bay ${origin.city} đi ${destination.city}`,
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: resultCount,
    },
  }

  const graph = {
    '@context': 'https://schema.org',
    '@graph': [breadcrumbList, searchResultsPage],
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: jsonLdText(graph) }}
    />
  )
}

/**
 * Structured data for /insurance (Organization + BreadcrumbList + FAQPage,
 * same graph shape as `FlightHomeJsonLd`).
 */
export async function InsuranceLandingJsonLd({ content }: { content: InsuranceLandingContent }) {
  const site = await getSiteInfo()
  const canonicalUrl = `${SITE_URL}${content.seo.canonicalPath}`

  const organization = buildTravelAgencySchema(site)

  const breadcrumbList = {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: 'Bảo hiểm du lịch', item: canonicalUrl },
    ],
  }

  const faqPage = {
    '@type': 'FAQPage',
    mainEntity: content.faqs
      .filter((faq) => faq.isActive)
      .map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: { '@type': 'Answer', text: faq.answer },
      })),
  }

  const graph = {
    '@context': 'https://schema.org',
    '@graph': [organization, breadcrumbList, faqPage],
  }

  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(graph) }} />
}

/** Structured data for `/insurance/kien-thuc/[slug]` — Organization + BreadcrumbList + Article, mirrors `FlightDetailJsonLd`'s shape. */
export async function InsuranceArticleJsonLd({ article, pageUrl }: { article: InsuranceArticle; pageUrl: string }) {
  const site = await getSiteInfo()
  const organization = buildTravelAgencySchema(site)

  const breadcrumbList = {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: 'Bảo hiểm du lịch', item: `${SITE_URL}/insurance` },
      { '@type': 'ListItem', position: 3, name: article.title, item: pageUrl },
    ],
  }

  const articleSchema = {
    '@type': 'Article',
    '@id': `${pageUrl}#article`,
    headline: article.title,
    description: article.excerpt,
    image: `${SITE_URL}${article.image.src}`,
    datePublished: article.publishedAt,
    author: organization,
    publisher: organization,
    mainEntityOfPage: pageUrl,
  }

  const graph = {
    '@context': 'https://schema.org',
    '@graph': [organization, breadcrumbList, articleSchema],
  }

  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(graph) }} />
}

/**
 * Structured data for `/ve-may-bay/chi-tiet/[flightId]` (EPIC-003 §8).
 * schema.org's `Flight` (a `Trip` subtype) maps directly onto
 * `FlightDetail` — the one case in this Flight module with a
 * purpose-built schema.org type instead of a generic one.
 */
export function FlightDetailJsonLd({ detail, pageUrl }: { detail: FlightDetail; pageUrl: string }) {
  const canonicalUrl = pageUrl.split('?')[0]

  const breadcrumbList = {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: 'Vé máy bay', item: `${SITE_URL}/ve-may-bay` },
      {
        '@type': 'ListItem',
        position: 3,
        name: `${detail.origin.city} → ${detail.destination.city}`,
        item: canonicalUrl,
      },
    ],
  }

  const flight = {
    '@type': 'Flight',
    '@id': `${canonicalUrl}#flight`,
    url: canonicalUrl,
    flightNumber: detail.flightNumber,
    airline: { '@type': 'Airline', name: detail.airlineName, iataCode: detail.airlineCode },
    departureAirport: {
      '@type': 'Airport',
      name: detail.origin.name,
      iataCode: detail.origin.code,
      address: { '@type': 'PostalAddress', addressLocality: detail.origin.city, addressCountry: detail.origin.country },
    },
    arrivalAirport: {
      '@type': 'Airport',
      name: detail.destination.name,
      iataCode: detail.destination.code,
      address: { '@type': 'PostalAddress', addressLocality: detail.destination.city, addressCountry: detail.destination.country },
    },
    departureTime: detail.segments[0].departTime,
    arrivalTime: detail.segments.at(-1)!.arriveTime,
    estimatedFlightDuration: `PT${detail.durationMinutes}M`,
  }

  const graph = {
    '@context': 'https://schema.org',
    '@graph': [breadcrumbList, flight],
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: jsonLdText(graph) }}
    />
  )
}

/**
 * Site-wide TravelAgency (rendered once in the root layout), so every page
 * (Liên hệ, Giới thiệu, listings) carries the business card: legal name,
 * address, GPS, hotline, areas served and official profiles. Pages that
 * also emit it use the same `@id`, which Google merges.
 */
export async function SiteJsonLd() {
  const [site, about] = await Promise.all([getSiteInfo(), getCmsPageContent('about')])
  // Every page: the business + the website (homepage link) that detail pages
  // point to with `publisher`/`isPartOf` (components/seo/page-entity-json-ld.tsx).
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      buildTravelAgencySchema(site, directoryProfileUrls(about.mediaMentions)),
      { '@type': 'WebSite', '@id': `${SITE_URL}/#website`, url: SITE_URL, name: ORGANIZATION_BRAND_NAME, inLanguage: 'vi-VN', publisher: travelAgencyRef() },
    ],
  }
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(graph) }} />
}
