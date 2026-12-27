import type { Metadata } from 'next'
import { shareImage } from '@/lib/media/optimized-image'
import Link from 'next/link'
import { getMicePage } from '@/lib/mice/mice-repository'
import type { MicePageContent } from '@/lib/mice/mice-page-content'
import { SiteChrome } from '@/components/site/site-chrome'
import { MiceHero } from '@/components/mice/mice-hero'
import { MiceDefinitionSection } from '@/components/mice/mice-definition-section'
import { MiceObjectivesSection } from '@/components/mice/mice-objectives-section'
import { MiceSolutionsSection } from '@/components/mice/mice-solutions-section'
import { MiceBenefitsSection } from '@/components/mice/mice-benefits-section'
import { MiceProcessSection } from '@/components/mice/mice-process-section'
import { MiceComponentsSection } from '@/components/mice/mice-components-section'
import { MiceProgramIdeasSection } from '@/components/mice/mice-program-ideas-section'
import { MiceCaseStudySection } from '@/components/mice/mice-case-study-section'
import { MiceMediaSection } from '@/components/mice/mice-media-section'
import { MiceCapabilitySection } from '@/components/mice/mice-capability-section'
import { MiceFaqSection } from '@/components/mice/mice-faq-section'
import { MiceFinalCta } from '@/components/mice/mice-final-cta'
import { MiceConsultationForm } from '@/components/mice/mice-consultation-form'
import { PromoSlot } from '@/components/promo/promo-slot'

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = (await getMicePage()).content
  return {
    title: seo.title,
    description: seo.description,
    alternates: { canonical: seo.canonicalPath },
    openGraph: {
      title: seo.title,
      description: seo.description,
      url: `https://www.minhviettravel.com${seo.canonicalPath}`,
      locale: 'vi_VN',
      type: 'website',
      images: [{ url: shareImage(seo.ogImage) }],
    },
  }
}

/** "Tìm hiểu thêm" row — internal links for SEO (brief §XIX), edited in Admin. */
function RelatedLinks({ related }: { related: MicePageContent['relatedLinks'] }) {
  if (related.links.length === 0) return null
  return (
    <div className="border-t border-border bg-background py-8">
      <div className="container-mv flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm">
        <span className="font-semibold text-mv-deep-navy">{related.label}</span>
        {related.links.map((l) => (
          <Link key={l.href} href={l.href} className="text-mv-journey-blue hover:underline">
            {l.label}
          </Link>
        ))}
      </div>
    </div>
  )
}

export default async function MicePage() {
  const { content, cms } = await getMicePage()

  return (
    <SiteChrome>
      <MiceHero hero={content.hero} />
      <PromoSlot placement="SERVICE_TOP" path="/mice" />
      <MiceDefinitionSection solutions={content.solutions} heading={cms.definition} />
      <MiceObjectivesSection objectives={content.objectives} heading={cms.objectives} />
      <MiceSolutionsSection solutions={content.solutions} heading={cms.solutions} />
      <MiceBenefitsSection categories={content.benefitCategories} heading={cms.benefits} />
      <MiceProcessSection steps={content.process} heading={cms.process} />
      <MiceComponentsSection groups={content.componentGroups} heading={cms.components} />
      <MiceProgramIdeasSection ideas={content.programIdeas} heading={cms.programIdeas} />
      <MiceCaseStudySection study={cms.caseStudy} />
      <MiceMediaSection items={content.mediaItems} heading={cms.media} />
      <MiceCapabilitySection points={content.capabilityPoints} stats={content.verifiedStats} heading={cms.capability} />
      <RelatedLinks related={cms.relatedLinks} />
      <MiceFaqSection faqs={content.faqs} heading={cms.faq} />
      <MiceFinalCta finalCta={content.finalCta} />
      <MiceConsultationForm heading={cms.form} />
    </SiteChrome>
  )
}
