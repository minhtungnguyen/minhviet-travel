import type { Metadata } from 'next'
import { shareImage } from '@/lib/media/optimized-image'
import { ShieldCheck } from 'lucide-react'
import { SiteChrome } from '@/components/site/site-chrome'
import { ServicePageJsonLd } from '@/components/seo/service-page-json-ld'
import { ServiceFaq, ServiceFinalCta } from '@/components/service-page/service-ui'
import { InsuranceHero } from '@/components/insurance/insurance-hero'
import { InsuranceWhyBuySection } from '@/components/insurance/insurance-why-buy-section'
import { InsuranceCalculatorSection } from '@/components/insurance/insurance-calculator-section'
import { InsuranceZonesSection } from '@/components/insurance/insurance-zones-section'
import { InsuranceProcessSection } from '@/components/insurance/insurance-process-section'
import { InsuranceBenefitsSection } from '@/components/insurance/insurance-benefits-section'
import { InsuranceCompareTable } from '@/components/insurance/insurance-compare-table'
import { InsuranceArticlesSection } from '@/components/insurance/insurance-articles-section'
import { getInsuranceLandingContent, getActiveArticleTeasers } from '@/lib/insurance/insurance-repository'
import { insuranceFaqGroups } from '@/lib/insurance/insurance-service-content'
import { getPublicFaqGroups } from '@/lib/faq/public-faq'
import { getHomepageContent } from '@/lib/cms/client'
import { SITE_URL } from '@/constants/seo'
import { PromoSlot } from '@/components/promo/promo-slot'

/** Re-read the CMS Hỏi đáp every 5 minutes; Admin edits also revalidate this path. */
export const revalidate = 300

const INSURANCE_SERVICE_OPTION = { value: 'insurance', label: 'Bảo hiểm du lịch' }

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getInsuranceLandingContent()
  return {
    title: seo.title,
    description: seo.description,
    alternates: { canonical: seo.canonicalPath },
    openGraph: {
      title: seo.title,
      description: seo.description,
      url: `${SITE_URL}${seo.canonicalPath}`,
      locale: 'vi_VN',
      type: 'website',
      images: [{ url: shareImage(seo.ogImage) }],
    },
    twitter: { card: 'summary_large_image', title: seo.title, description: seo.description, images: [shareImage(seo.ogImage)] },
  }
}

/**
 * Travel insurance (DBV) service page, bright look shared with /ve-may-bay
 * and /visa. Product facts and rate tables: docs/insurance/Tờ rơi du lịch
 * quốc tế DBV.pdf. Hỏi đáp is editable in Admin → Hỏi đáp (page key
 * `insurance`), falling back to lib/insurance/insurance-service-content.ts.
 * Articles under /insurance/kien-thuc are unchanged.
 */
export default async function InsurancePage() {
  const content = await getInsuranceLandingContent()
  const articles = await getActiveArticleTeasers()
  const { coreServices, finalCta: homepageFinalCta } = await getHomepageContent()
  const faqGroups = (await getPublicFaqGroups('insurance')) ?? insuranceFaqGroups

  const existingServiceOptions = coreServices.groups.flatMap((group) => group.services).map((service) => ({ value: service.id, label: service.title }))
  const serviceOptions = existingServiceOptions.some((o) => o.value === INSURANCE_SERVICE_OPTION.value)
    ? existingServiceOptions
    : [INSURANCE_SERVICE_OPTION, ...existingServiceOptions]

  return (
    <SiteChrome>
      <ServicePageJsonLd
        path={content.seo.canonicalPath}
        title={content.seo.title}
        description={content.seo.description}
        image={content.seo.ogImage}
        breadcrumbName="Bảo hiểm du lịch"
        serviceName="Bảo hiểm du lịch quốc tế DBV"
        serviceType="Đại lý bảo hiểm du lịch"
        faqGroups={faqGroups}
      />
      <InsuranceHero content={content.hero} minPremiumVnd={Math.min(...content.premiumRates.map((rate) => rate.rate.vnd))} />
      <PromoSlot placement="SERVICE_TOP" path="/insurance" />
      <InsuranceWhyBuySection content={content.whyBuy} />
      <InsuranceZonesSection content={content.zones} premiumRates={content.premiumRates} />
      <InsuranceCalculatorSection content={content.calculator} plans={content.plans} premiumRates={content.premiumRates} finalCtaContent={homepageFinalCta} serviceOptions={serviceOptions} />
      <InsuranceProcessSection content={content.process} providerHotline={content.provider.hotline} />
      <InsuranceBenefitsSection content={content.benefits} benefitRows={content.benefitRows} />
      <InsuranceCompareTable content={content.compare} plans={content.plans} rows={content.benefitRows} />
      <ServiceFaq
        path="/insurance"
        groups={faqGroups}
        title={content.faqSection.title}
        description={content.faqSection.description}
      />
      <InsuranceArticlesSection content={content.articles} articles={articles} />
      <ServiceFinalCta
        icon={ShieldCheck}
        title={content.finalCta.headline}
        description={`${content.finalCta.description} Tổng đài CSKH ${content.provider.name}: ${content.provider.hotline}.`}
        primary={{ label: content.finalCta.primaryCta.label, href: content.finalCta.primaryCta.href }}
      />
    </SiteChrome>
  )
}
