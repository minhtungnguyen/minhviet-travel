import { ORGANIZATION_BRAND_NAME, SITE_URL } from '@/constants/seo'
import { shareImage } from '@/lib/media/optimized-image'

/**
 * Structured data for detail pages that had none: Khách sạn/Resort, Du
 * thuyền, Ưu đãi (owner 20/12/2026: "kèm link trang chủ Minh Việt Travel").
 * Every node points to the one business and the one website the layout
 * describes (`/#organization`, `/#website`, see SiteJsonLd), so Google ties
 * each page to the homepage https://www.minhviettravel.com.
 *
 * No prices or offers: hotels, cruises and deals are quoted on request.
 */

const ORG_REF = { '@id': `${SITE_URL}/#organization`, name: ORGANIZATION_BRAND_NAME, url: SITE_URL }
const SITE_REF = { '@id': `${SITE_URL}/#website` }

const absolute = (url: string) => (url.startsWith('http') ? url : `${SITE_URL}${url.startsWith('/') ? '' : '/'}${url}`)

function serialize(graph: unknown) {
  // Escape "<" so no text can close the <script> element.
  return JSON.stringify(graph).replace(/</g, '\\u003c')
}

function breadcrumbList(items: { name: string; path: string }[]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: [{ name: 'Trang chủ', path: '/' }, ...items].map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absolute(item.path),
    })),
  }
}

function webPage(url: string, name: string, description: string, mainEntityId: string) {
  return {
    '@type': 'WebPage',
    '@id': `${url}#page`,
    url,
    name,
    description,
    inLanguage: 'vi-VN',
    isPartOf: SITE_REF,
    publisher: ORG_REF,
    mainEntity: { '@id': mainEntityId },
  }
}

export type ShowroomJsonLdInput = {
  kind: 'HOTEL' | 'CRUISE'
  path: string
  /** "Khách sạn & Resort" / "Du thuyền": the listing page name. */
  sectionName: string
  sectionPath: string
  name: string
  title: string
  description: string
  images: string[]
  /** RESORT → schema.org Resort, the rest Hotel. */
  propertyType?: string | null
  starRating?: number | null
  address?: string | null
  areaName?: string | null
  departure?: string | null
  amenities?: string[]
}

export function ShowroomItemJsonLd(i: ShowroomJsonLdInput) {
  const url = absolute(i.path)
  const id = `${url}#${i.kind === 'HOTEL' ? 'hotel' : 'trip'}`
  const images = i.images.map((src) => absolute(shareImage(src)))
  const entity =
    i.kind === 'HOTEL'
      ? {
          '@type': i.propertyType === 'RESORT' || /resort/i.test(i.name) ? 'Resort' : 'Hotel',
          '@id': id,
          name: i.name,
          description: i.description,
          url,
          ...(images.length ? { image: images } : {}),
          ...(i.address || i.areaName
            ? { address: { '@type': 'PostalAddress', ...(i.address ? { streetAddress: i.address } : {}), ...(i.areaName ? { addressLocality: i.areaName } : {}), addressCountry: 'VN' } }
            : {}),
          ...(i.starRating ? { starRating: { '@type': 'Rating', ratingValue: i.starRating } } : {}),
          ...(i.amenities?.length ? { amenityFeature: i.amenities.slice(0, 20).map((name) => ({ '@type': 'LocationFeatureSpecification', name, value: true })) } : {}),
        }
      : {
          '@type': 'TouristTrip',
          '@id': id,
          name: i.name,
          description: i.description,
          url,
          ...(images.length ? { image: images } : {}),
          ...(i.areaName ? { touristType: 'Du thuyền', itinerary: { '@type': 'Place', name: i.areaName } } : {}),
          provider: ORG_REF,
        }
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      webPage(url, i.title, i.description, id),
      breadcrumbList([
        { name: i.sectionName, path: i.sectionPath },
        { name: i.name, path: i.path },
      ]),
      entity,
    ],
  }
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serialize(graph) }} />
}

export function DealJsonLd({
  path,
  title,
  headline,
  description,
  image,
  publishedAt,
  sectionName,
  sectionPath,
}: {
  path: string
  title: string
  headline: string
  description: string
  image?: string | null
  publishedAt?: string | null
  sectionName: string
  sectionPath: string
}) {
  const url = absolute(path)
  const id = `${url}#article`
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      webPage(url, title, description, id),
      breadcrumbList([
        { name: sectionName, path: sectionPath },
        { name: headline, path },
      ]),
      {
        '@type': 'Article',
        '@id': id,
        headline: headline.slice(0, 110),
        description,
        mainEntityOfPage: url,
        ...(image ? { image: [absolute(shareImage(image))] } : {}),
        ...(publishedAt ? { datePublished: publishedAt } : {}),
        inLanguage: 'vi-VN',
        author: ORG_REF,
        publisher: ORG_REF,
        isPartOf: SITE_REF,
      },
    ],
  }
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serialize(graph) }} />
}
