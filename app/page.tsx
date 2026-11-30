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

export default async function HomePage() {
  const content = await getHomepageContent()

  return (
    <SiteChrome>
      <HomepageJsonLd content={content} />
      <HeroSection />
      <TrustStripSection />
      <CoreServicesSection />
      <PromoSlot placement="HOME_TOP" />
      <EnterpriseMiceSection />
      <GroupToursSection market="INTERNATIONAL" />
      <GroupToursSection market="DOMESTIC" />
      <DestinationsSection />
      <PromoSlot placement="HOME_MIDDLE" />
      <BrandCenterSection />
      <LatestNewsSection />
      <ConsultationInspirationSection />
    </SiteChrome>
  )
}
