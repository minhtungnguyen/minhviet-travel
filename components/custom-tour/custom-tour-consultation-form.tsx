import { getHomepageContent } from '@/lib/cms/client'
import { ConsultationTabs } from '@/components/homepage/consultation-tabs'
import { SectionHeader } from '@/components/mv/section'
import type { CustomTourContent } from '@/lib/custom-tour/custom-tour-content'

/**
 * Reuses the exact same `ConsultationTabs` → `LeadForm` → `submitLeadAction`
 * path as the Homepage — no parallel form/submit logic. Only additive
 * prefill is layered on top: a landing-specific service option prepended
 * (and selected by default) plus hidden CRM tags, per task brief §14.
 */
export async function CustomTourConsultationForm({ content }: { content: CustomTourContent['form'] }) {
  const { finalCta, coreServices } = await getHomepageContent()
  const serviceOptions = [
    content.defaultOption,
    ...coreServices.groups.flatMap((group) => group.services).map((service) => ({
      value: service.id,
      label: service.title,
    })),
  ]

  return (
    <section id="custom-tour-form" className="scroll-mt-20 border-t border-mv-border-soft bg-mv-deep-navy py-16 lg:py-20">
      <div className="container-mv">
        <SectionHeader
          eyebrow={content.eyebrow}
          title={content.title}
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
            }}
          />
        </div>
      </div>
    </section>
  )
}
