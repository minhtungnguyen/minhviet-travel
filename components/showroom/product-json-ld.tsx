import { ORGANIZATION_LOGO, ORGANIZATION_NAME, ORGANIZATION_PHONE, ORGANIZATION_SAME_AS, SITE_URL } from '@/constants/seo'
import type { ShowroomGroup } from '@/lib/showroom/catalog-repository'
import type { ShowroomPageContent } from '@/lib/showroom/page-content'
import type { ShowroomDestination, ShowroomProduct } from '@/lib/showroom/schema'
import { jsonLdText } from '@/lib/seo/json-ld-text'

const organization = {
  '@type': 'TravelAgency',
  '@id': `${SITE_URL}/#organization`,
  name: ORGANIZATION_NAME,
  alternateName: 'Minh Việt Travel',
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
  sameAs: [...ORGANIZATION_SAME_AS],
}

function JsonLd({ data }: { data: unknown }) {
  // `<` escaped so a "</script>" inside any text can never close the tag.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(data) }} />
}

function faqPage(url: string, items: { question: string; answer: string }[]) {
  return {
    '@type': 'FAQPage',
    '@id': `${url}#faq`,
    mainEntity: items.map((q) => ({ '@type': 'Question', name: q.question, acceptedAnswer: { '@type': 'Answer', text: q.answer } })),
  }
}

function breadcrumbs(items: { name: string; url: string }[]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({ '@type': 'ListItem', position: i + 1, name: item.name, item: item.url })),
  }
}

/** Landing page: agency, breadcrumb, ItemList of every product, FAQPage from the rendered Q&A. */
export function ShowroomLandingJsonLd({ content, groups, path }: { content: ShowroomPageContent; groups: ShowroomGroup[]; path?: string }) {
  const url = `${SITE_URL}${path ?? content.basePath}`
  const products = groups.flatMap((g) => g.products.map((p) => ({ p, d: g.destination })))
  const faqs = content.faqGroups.flatMap((g) => g.items)
  const crumbs = [
    { name: 'Trang chủ', url: `${SITE_URL}/` },
    { name: content.label, url: `${SITE_URL}${content.basePath}` },
  ]
  if (path && groups[0]) crumbs.push({ name: groups[0].destination.name, url })
  const graph = [
    organization,
    breadcrumbs(crumbs),
    {
      '@type': 'ItemList',
      '@id': `${url}#danh-sach`,
      name: content.listing.title,
      itemListElement: products.map(({ p, d }, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: p.title,
        url: `${SITE_URL}${content.basePath}/${d.slug}/${p.slug}`,
      })),
    },
    ...(path ? [] : [faqPage(url, faqs)]),
  ]
  return <JsonLd data={{ '@context': 'https://schema.org', '@graph': graph }} />
}

/** Product page: TouristTrip (combo) or TouristAttraction (ticket), offered by the agency, plus FAQPage. */
export function ShowroomProductJsonLd({
  content,
  product,
  destination,
  faqs,
}: {
  content: ShowroomPageContent
  product: ShowroomProduct
  destination: ShowroomDestination
  faqs: { question: string; answer: string }[]
}) {
  const url = `${SITE_URL}${content.basePath}/${destination.slug}/${product.slug}`
  const image = (product.image ?? destination.image)?.src
  const place = { '@type': 'Place', name: `${destination.name}, ${destination.region}`, address: { '@type': 'PostalAddress', addressRegion: destination.region, addressCountry: 'VN' } }
  const item =
    content.kind === 'combo'
      ? {
          '@type': 'TouristTrip',
          '@id': `${url}#trip`,
          name: product.title,
          description: product.summary,
          url,
          ...(image ? { image: `${SITE_URL}${image}` } : {}),
          touristType: product.goodFor,
          itinerary: { '@type': 'ItemList', itemListElement: product.includes.map((name, i) => ({ '@type': 'ListItem', position: i + 1, name })) },
          provider: { '@id': `${SITE_URL}/#organization` },
          subjectOf: place,
        }
      : {
          '@type': 'TouristAttraction',
          '@id': `${url}#attraction`,
          name: product.provider ? `${product.title} (${product.provider})` : product.title,
          description: product.summary,
          url,
          ...(image ? { image: `${SITE_URL}${image}` } : {}),
          touristType: product.goodFor,
          address: place.address,
          containedInPlace: place,
        }
  const graph = [
    organization,
    breadcrumbs([
      { name: 'Trang chủ', url: `${SITE_URL}/` },
      { name: content.label, url: `${SITE_URL}${content.basePath}` },
      { name: destination.name, url: `${SITE_URL}${content.basePath}/${destination.slug}` },
      { name: product.title, url },
    ]),
    item,
    faqPage(url, faqs),
  ]
  return <JsonLd data={{ '@context': 'https://schema.org', '@graph': graph }} />
}
