import {
  SITE_URL,
  ORGANIZATION_SAME_AS,
  ORGANIZATION_NAME,
  ORGANIZATION_LOGO,
  ORGANIZATION_PHONE,
  ORGANIZATION_EMAIL,
} from '@/constants/seo'
import { MV_OFFICE_STREET } from '@/lib/service-page/contact'
import type { ServiceFaqGroup } from '@/lib/service-page/contact'
import { jsonLdText } from '@/lib/seo/json-ld-text'

/**
 * Structured data for a bright service page (/visa, /insurance): the
 * agency with its real address, the Service it offers, the WebPage,
 * breadcrumbs, and FAQPage built from the exact Q&A text rendered on the
 * page (same graph shape as FlightServiceJsonLd).
 */
export function ServicePageJsonLd({
  path,
  title,
  description,
  image,
  breadcrumbName,
  serviceName,
  serviceType,
  faqGroups,
}: {
  path: string
  title: string
  description: string
  image: string
  breadcrumbName: string
  serviceName: string
  serviceType: string
  faqGroups: ServiceFaqGroup[]
}) {
  const pageUrl = `${SITE_URL}${path}`

  const organization = {
    '@type': 'TravelAgency',
    '@id': `${SITE_URL}/#organization`,
    name: ORGANIZATION_NAME,
    alternateName: 'Minh Việt Travel',
    url: SITE_URL,
    logo: `${SITE_URL}${ORGANIZATION_LOGO}`,
    telephone: ORGANIZATION_PHONE,
    email: ORGANIZATION_EMAIL,
    address: {
      '@type': 'PostalAddress',
      streetAddress: MV_OFFICE_STREET,
      addressLocality: 'Gia Viên, Hải Phòng',
      addressRegion: 'Hải Phòng',
      addressCountry: 'VN',
    },
    sameAs: ORGANIZATION_SAME_AS,
  }

  const service = {
    '@type': 'Service',
    '@id': `${pageUrl}#service`,
    name: serviceName,
    serviceType,
    provider: { '@id': `${SITE_URL}/#organization` },
    areaServed: { '@type': 'Country', name: 'Việt Nam' },
    url: pageUrl,
    availableChannel: {
      '@type': 'ServiceChannel',
      name: 'Hotline Minh Việt Travel',
      servicePhone: { '@type': 'ContactPoint', telephone: ORGANIZATION_PHONE, contactType: 'customer service' },
    },
  }

  const webPage = {
    '@type': 'WebPage',
    '@id': pageUrl,
    url: pageUrl,
    name: title,
    description,
    inLanguage: 'vi-VN',
    about: { '@id': `${pageUrl}#service` },
    primaryImageOfPage: `${SITE_URL}${image}`,
  }

  const breadcrumbList = {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: breadcrumbName, item: pageUrl },
    ],
  }

  const faqs = faqGroups.flatMap((group) => group.items)
  const faqPage =
    faqs.length > 0
      ? {
          '@type': 'FAQPage',
          '@id': `${pageUrl}#hoi-dap`,
          mainEntity: faqs.map((faq) => ({
            '@type': 'Question',
            name: faq.question,
            acceptedAnswer: { '@type': 'Answer', text: faq.answer },
          })),
        }
      : null

  const graph = {
    '@context': 'https://schema.org',
    '@graph': [organization, service, webPage, breadcrumbList, ...(faqPage ? [faqPage] : [])],
  }

  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdText(graph) }} />
}
