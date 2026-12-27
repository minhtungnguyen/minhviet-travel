import type { Metadata } from 'next'
import { shareImage } from '@/lib/media/optimized-image'
import { Stamp } from 'lucide-react'
import { SiteChrome } from '@/components/site/site-chrome'
import { ServicePageJsonLd } from '@/components/seo/service-page-json-ld'
import { ServiceFaq, ServiceFinalCta } from '@/components/service-page/service-ui'
import { ServiceConsultation } from '@/components/service-page/service-consultation'
import {
  VISA_FORM_ID,
  VisaAseanBand,
  VisaCountries,
  VisaCrossSell,
  VisaHero,
  VisaHighlights,
  VisaProcess,
  VisaScope,
  VisaSupportServices,
} from '@/components/visa/visa-service-sections'
import { VisaCatalogSection } from '@/components/visa/visa-catalog-section'
import { visaCatalogRegions } from '@/lib/visa/visa-catalog'
import { getPublicVisaCatalog } from '@/lib/visa/visa-catalog-repository'
import { getVisaPageContent } from '@/lib/visa/visa-page-repository'
import { visaServiceSeo, visaFaqGroups } from '@/lib/visa/visa-service-content'
import { SITE_URL } from '@/constants/seo'
import { getPublicFaqGroups } from '@/lib/faq/public-faq'
import { PromoSlot } from '@/components/promo/promo-slot'

/** Re-read the CMS (page text, Danh mục visa, Hỏi đáp) every 5 minutes; Admin edits also revalidate this path. */
export const revalidate = 300

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getVisaPageContent()
  const url = `${SITE_URL}${visaServiceSeo.canonicalPath}`
  return {
    title: seo.title,
    description: seo.description,
    alternates: { canonical: visaServiceSeo.canonicalPath },
    openGraph: { title: seo.title, description: seo.description, url, locale: 'vi_VN', type: 'website', images: [{ url: shareImage(seo.ogImage) }] },
    twitter: { card: 'summary_large_image', title: seo.title, description: seo.description, images: [shareImage(seo.ogImage)] },
  }
}

/**
 * Visa service page. Every word and photo comes from one of three seams:
 * - getVisaPageContent(): page text and images (lib/visa/visa-page-content.ts,
 *   moving to the shared Admin page editor),
 * - getPublicVisaCatalog(): Admin → Danh mục visa,
 * - getPublicFaqGroups('visa'): Admin → Hỏi đáp.
 * Facts still to be confirmed: docs/visa/VISA-SERVICE-PAGE.md.
 */
export default async function VisaPage() {
  const [content, catalog, cmsFaq] = await Promise.all([getVisaPageContent(), getPublicVisaCatalog(), getPublicFaqGroups('visa')])
  const faqGroups = cmsFaq ?? visaFaqGroups

  return (
    <SiteChrome>
      <ServicePageJsonLd
        path={visaServiceSeo.canonicalPath}
        title={content.seo.title}
        description={content.seo.description}
        image={content.seo.ogImage}
        breadcrumbName="Visa"
        serviceName="Tư vấn và chuẩn bị hồ sơ visa"
        serviceType="Dịch vụ hỗ trợ thị thực"
        faqGroups={faqGroups}
      />
      <VisaHero content={content.hero} countries={content.countries.items} />
      <VisaHighlights items={content.highlights} />
      <PromoSlot placement="SERVICE_TOP" path="/visa" />
      <VisaScope content={content.scope} />
      <VisaProcess content={content.process} />
      <VisaCountries content={content.countries} />
      <VisaCatalogSection content={content.catalog} countries={catalog.countries} regions={visaCatalogRegions} quoteHref={`#${VISA_FORM_ID}`} />
      <VisaSupportServices content={content.supportServices} items={catalog.supportServices} />
      <VisaAseanBand content={content.asean} />
      <ServiceConsultation
        id={VISA_FORM_ID}
        title={content.consultation.title}
        description={content.consultation.description}
        service={{ value: 'visa', label: 'Visa' }}
        prefill={{ source: 'VISA_LANDING', landingIntent: 'VISA', serviceType: 'VISA' }}
      />
      <ServiceFaq path="/visa" groups={faqGroups} title={content.faq.title} description={content.faq.description} />
      <VisaCrossSell content={content.crossSell} />
      <ServiceFinalCta
        icon={Stamp}
        title={content.finalCta.title}
        description={content.finalCta.description}
        primary={{ label: content.finalCta.primary, href: `#${VISA_FORM_ID}` }}
      />
    </SiteChrome>
  )
}
