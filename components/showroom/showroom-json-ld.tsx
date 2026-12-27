import { ORGANIZATION_NAME, ORGANIZATION_PHONE, SITE_URL } from '@/constants/seo'
import type { ShowroomArea, ShowroomItem } from '@/modules/showroom/schemas/showroom.schema'
import type { ShowroomKindConfig } from '@/lib/showroom/showroom-config'
import { AMENITY_LABELS, visibleStars } from '@/lib/showroom/hotel-spec'
import { jsonLdText } from '@/lib/seo/json-ld-text'

/** Stars for Google: from the spec card when it is filled (only with a source), else the old class label. */
function hotelStars(item: ShowroomItem): string | null {
  if (item.propertyType || item.starBasis || item.starRating) {
    const stars = visibleStars(item)
    return stars ? String(stars) : null
  }
  return (item.classLabel ?? '').match(/(\d)\s*sao/i)?.[1] ?? null
}

function hotelType(item: ShowroomItem) {
  if (item.propertyType === 'RESORT') return 'Resort'
  if (item.propertyType === 'HOTEL') return 'Hotel'
  if (item.propertyType) return item.propertyType === 'APARTMENT' ? 'Accommodation' : 'LodgingBusiness'
  return /resort/i.test(item.classLabel ?? item.name) ? 'Resort' : 'Hotel'
}

/**
 * Structured data for the showroom. Kept next to the showroom components
 * (not in components/seo/json-ld.tsx, which other open PRs edit).
 * No `offers`/price on purpose: the showroom never publishes prices, and
 * an Offer without a real price would be invalid for Google anyway.
 */

const abs = (src: string) => (src.startsWith('http') ? src : `${SITE_URL}${src}`)

function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(data) }} />
}

function breadcrumb(config: ShowroomKindConfig, item?: ShowroomItem) {
  const list = [
    { name: 'Trang chủ', url: SITE_URL },
    { name: config.label, url: `${SITE_URL}${config.basePath}` },
    ...(item ? [{ name: item.name, url: `${SITE_URL}${config.basePath}/${item.slug}` }] : []),
  ]
  return {
    '@type': 'BreadcrumbList',
    itemListElement: list.map((entry, index) => ({ '@type': 'ListItem', position: index + 1, name: entry.name, item: entry.url })),
  }
}

const provider = {
  '@type': 'TravelAgency',
  '@id': `${SITE_URL}/#organization`,
  name: ORGANIZATION_NAME,
  url: SITE_URL,
  telephone: ORGANIZATION_PHONE,
}

export function ShowroomListingJsonLd({ config, items }: { config: ShowroomKindConfig; items: ShowroomItem[] }) {
  return (
    <JsonLd
      data={{
        '@context': 'https://schema.org',
        '@graph': [
          breadcrumb(config),
          {
            '@type': 'ItemList',
            name: config.heroTitle,
            itemListElement: items.map((item, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              url: `${SITE_URL}${config.basePath}/${item.slug}`,
              name: item.name,
            })),
          },
        ],
      }}
    />
  )
}

export function ShowroomItemJsonLd({
  config,
  item,
  area,
}: {
  config: ShowroomKindConfig
  item: ShowroomItem
  area?: ShowroomArea
}) {
  const url = `${SITE_URL}${config.basePath}/${item.slug}`
  const images = item.gallery.filter((image) => !image.illustrative).map((image) => abs(image.src))
  const amenityNames = [...new Set([...(item.spec?.amenityKeys ?? []).map((key) => AMENITY_LABELS[key]), ...item.amenities])]
  const amenityFeature = amenityNames.map((name) => ({ '@type': 'LocationFeatureSpecification', name, value: true }))
  const stars = config.kind === 'HOTEL' ? hotelStars(item) : null
  const policies = item.spec?.policies

  const entity =
    config.kind === 'HOTEL'
      ? {
          '@type': hotelType(item),
          '@id': `${url}#hotel`,
          name: item.name,
          description: item.summary,
          url,
          ...(images.length ? { image: images } : {}),
          ...(item.location.address
            ? { address: { '@type': 'PostalAddress', streetAddress: item.location.address, addressCountry: 'VN' } }
            : {}),
          ...(stars ? { starRating: { '@type': 'Rating', ratingValue: stars } } : {}),
          ...(policies?.checkIn ? { checkinTime: policies.checkIn } : {}),
          ...(policies?.checkOut ? { checkoutTime: policies.checkOut } : {}),
          ...(item.spec?.totalRooms ? { numberOfRooms: item.spec.totalRooms } : {}),
          ...(item.spec?.amenityKeys.includes('PETS') ? { petsAllowed: true } : {}),
          amenityFeature,
        }
      : {
          '@type': 'BoatTrip',
          '@id': `${url}#trip`,
          name: item.name,
          description: item.summary,
          url,
          ...(images.length ? { image: images } : {}),
          ...(item.location.departure ? { departureBoatTerminal: { '@type': 'BoatTerminal', name: item.location.departure } } : {}),
          ...(area ? { touristType: area.name } : {}),
          itinerary: item.itinerary.map((stop) => ({ '@type': 'TouristAttraction', name: stop.title })),
          provider,
        }

  return <JsonLd data={{ '@context': 'https://schema.org', '@graph': [breadcrumb(config, item), entity] }} />
}

export function ShowroomFaqJsonLd({ faqs }: { faqs: { question: string; answer: string }[] }) {
  if (faqs.length === 0) return null
  return (
    <JsonLd
      data={{
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: faqs.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: { '@type': 'Answer', text: faq.answer },
        })),
      }}
    />
  )
}
