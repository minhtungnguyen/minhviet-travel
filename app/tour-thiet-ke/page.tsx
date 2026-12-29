import type { Metadata } from 'next'
import { shareImage } from '@/lib/media/optimized-image'
import { SiteChrome } from '@/components/site/site-chrome'
import { CustomTourHero } from '@/components/custom-tour/custom-tour-hero'
import { AudienceSection } from '@/components/custom-tour/audience-section'
import { ProgramTypesSection } from '@/components/custom-tour/program-types-section'
import { ProcessSection } from '@/components/custom-tour/process-section'
import { CustomizationSection } from '@/components/custom-tour/customization-section'
import { InspirationProgramsSection } from '@/components/custom-tour/inspiration-programs-section'
import { CapabilitySection } from '@/components/custom-tour/capability-section'
import { CaseStudyGallery } from '@/components/custom-tour/case-study-gallery'
import { CustomTourFAQ } from '@/components/custom-tour/custom-tour-faq'
import { CustomTourFinalCta } from '@/components/custom-tour/custom-tour-final-cta'
import { CustomTourConsultationForm } from '@/components/custom-tour/custom-tour-consultation-form'
import { PromoSlot } from '@/components/promo/promo-slot'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { getSamplePrograms } from '@/lib/custom-tour/programs-public'
import { getSiteMenu } from '@/lib/site-menu/get-site-menu'
import { menuParentOf } from '@/lib/site-menu/menu-breadcrumb'
import { SITE_URL } from '@/constants/seo'
import { showcasePrograms, visiblePrograms } from '@/lib/custom-tour/sample-programs-content'

const PATH = '/tour-thiet-ke'

/** Content: Admin → Nội dung trang → key `tour-thiet-ke` (code seed while CMS is empty). */
export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getCmsPageContent('tour-thiet-ke')
  return {
    title: seo.title,
    description: seo.description,
    alternates: { canonical: PATH },
    openGraph: {
      title: seo.title,
      description: seo.description,
      url: `${SITE_URL}${PATH}`,
      locale: 'vi_VN',
      type: 'website',
      images: [{ url: shareImage(seo.ogImage) }],
    },
  }
}

/**
 * Conversion landing page for the Homepage Hero's "Thiết kế chương trình
 * riêng" CTA — content-first (10 storytelling sections), form last. Every
 * section is a Server Component; only the reused `ConsultationTabs` form
 * tree is interactive. Text and images: CMS key `tour-thiet-ke`.
 */
export const revalidate = 600

export default async function CustomTourLandingPage() {
  const [c, menu, samples] = await Promise.all([getCmsPageContent('tour-thiet-ke'), getSiteMenu(), getSamplePrograms()])
  const library = { featured: showcasePrograms(samples), total: visiblePrograms(samples).length, listing: samples.listing }
  return (
    <SiteChrome>
      <CustomTourHero hero={c.hero} parent={menuParentOf(menu, PATH)} />
      <PromoSlot placement="SERVICE_TOP" path={PATH} />
      <AudienceSection content={c.audiences} />
      <ProgramTypesSection content={c.programTypes} />
      <ProcessSection content={c.process} />
      <CustomizationSection content={c.customization} />
      <InspirationProgramsSection content={c.inspiration} library={library} />
      <CapabilitySection content={c.capability} />
      <CaseStudyGallery content={c.gallery} />
      <CustomTourFAQ content={c.faq} />
      <CustomTourFinalCta content={c.finalCta} />
      <CustomTourConsultationForm content={c.form} />
    </SiteChrome>
  )
}
