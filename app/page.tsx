import type { Metadata } from 'next'
import { SiteChrome } from '@/components/site/site-chrome'
import { HomepageJsonLd } from '@/components/seo/json-ld'
import { getHomepageContent } from '@/lib/cms/client'
import { SITE_URL } from '@/constants/seo'
import { HeroSection } from '@/sections/hero-section'
import { TrustStripSection } from '@/sections/trust-strip-section'
import { CoreServicesSection } from '@/sections/core-services-section'
import { EnterpriseMiceSection } from '@/sections/enterprise-mice-section'
import { GroupToursSection } from '@/sections/group-tours-section'
import { DealsSection } from '@/sections/deals-section'
import { DestinationsSection } from '@/sections/destinations-section'
import { BrandCenterSection } from '@/sections/brand-center-section'
import { LatestNewsSection } from '@/sections/latest-news-section'
import { ConsultationInspirationSection } from '@/sections/consultation-inspiration-section'
import { PromoSlot } from '@/components/promo/promo-slot'

// Re-render at most every 5 minutes so newly published Content Hub
// articles reach the homepage news block without a redeploy.
export const revalidate = 300

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getHomepageContent()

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
    },
  }
}

export default function HomePage() {
  return (
    <SiteChrome>
      <HomepageJsonLd />
      <HeroSection />
      {/* Order (30/12/2026): what we sell and the first priced tours come
          before the company story; the form comes before the long reads. */}
      <CoreServicesSection />
      <DealsSection />
      <PromoSlot placement="HOME_TOP" />
      <GroupToursSection market="INTERNATIONAL" />
      <TrustStripSection />
      <EnterpriseMiceSection />
      <GroupToursSection market="DOMESTIC" />
      <DestinationsSection />
      <PromoSlot placement="HOME_MIDDLE" />
      <ConsultationInspirationSection />
      <BrandCenterSection />
      <LatestNewsSection />
    </SiteChrome>
  )
}
