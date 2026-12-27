import { getHomepageContent } from '@/lib/cms/client'
import { ConsultationTabs } from '@/components/homepage/consultation-tabs'
import { SectionHeader } from '@/components/mv/section'
import type { SampleProgramsContent } from '@/lib/custom-tour/sample-programs-content'

export const SAMPLE_PROGRAM_FORM_ID = 'chuong-trinh-mau-form'

/**
 * Same lead path as /tour-thiet-ke (ConsultationTabs → LeadForm →
 * submitLeadAction). On a program page the chosen program travels with the
 * lead as `aiContext`, so staff see which sample the customer liked.
 */
export async function SampleProgramForm({ content, programTitle }: { content: SampleProgramsContent['form']; programTitle?: string }) {
  const { finalCta, coreServices } = await getHomepageContent()
  const serviceOptions = [
    content.defaultOption,
    ...coreServices.groups.flatMap((group) => group.services).map((service) => ({ value: service.id, label: service.title })),
  ]
  return (
    <section id={SAMPLE_PROGRAM_FORM_ID} className="scroll-mt-20 border-t border-mv-border-soft bg-mv-deep-navy py-16 lg:py-20">
      <div className="container-mv">
        <SectionHeader
          eyebrow={content.eyebrow}
          title={content.title}
          description={programTitle ? `Chương trình mẫu: ${programTitle}` : content.description || undefined}
          onDark
          className="mx-auto max-w-xl text-center"
        />
        <div className="mx-auto mt-10 max-w-xl">
          <ConsultationTabs
            content={finalCta}
            serviceOptions={serviceOptions}
            defaultTab="organization"
            prefill={{
              source: 'CUSTOM_TOUR_LANDING',
              landingIntent: 'CUSTOM_DESIGN',
              serviceType: 'GROUP_TOUR',
              defaultServiceInterest: content.defaultOption.value,
              aiContext: programTitle ? `Khách quan tâm chương trình mẫu tour đoàn: ${programTitle}` : undefined,
            }}
          />
        </div>
      </div>
    </section>
  )
}
