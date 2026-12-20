import { getHomepageContent } from '@/lib/cms/client'
import { ConsultationTabs } from '@/components/homepage/consultation-tabs'
import { SectionHeading } from '@/components/homepage/section-heading'
import type { ShowroomKindConfig } from '@/lib/showroom/showroom-config'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { HOTEL_SPEC_CMS_KEY } from '@/lib/showroom/hotel-spec-content'

/**
 * Same wiring as `combo-consultation-form.tsx`: the shared
 * ConsultationTabs → LeadForm → submitLeadAction path, with CRM tags so a
 * lead from a ship/hotel page arrives saying which one the visitor wanted.
 */
export async function ShowroomConsultationForm({ config, itemName }: { config: ShowroomKindConfig; itemName?: string }) {
  const [{ finalCta, coreServices }, hotelText] = await Promise.all([
    getHomepageContent(),
    // Hotels ask for stay dates, rooms and guests (audit 20/12, mục G); labels from Admin → Nội dung trang.
    config.kind === 'HOTEL' ? getCmsPageContent(HOTEL_SPEC_CMS_KEY) : null,
  ])
  const existing = coreServices.groups
    .flatMap((group) => group.services)
    .map((service) => ({ value: service.id, label: service.title }))
  const serviceOptions = existing.some((option) => option.value === config.serviceOption.value)
    ? existing
    : [config.serviceOption, ...existing]

  return (
    <section id="bao-gia" className="scroll-mt-32 border-t border-mv-border-soft bg-gradient-mv-consultation py-16 lg:py-20">
      <div className="container-mv">
        <SectionHeading
          eyebrow="Nhận báo giá"
          title={itemName ? `Nhận báo giá ${itemName}` : `Nhận báo giá ${config.label.toLowerCase()}`}
          onDark
          align="center"
          className="mx-auto max-w-xl"
        />
        <div className="mx-auto mt-10 max-w-xl">
          <ConsultationTabs
            content={finalCta}
            serviceOptions={serviceOptions}
            defaultTab="individual"
            prefill={{
              source: config.leadSource,
              landingIntent: config.kind,
              serviceType: config.kind,
              defaultServiceInterest: config.serviceOption.value,
              aiContext: itemName ? `Quan tâm: ${itemName}` : undefined,
              stayFields: hotelText?.quoteForm,
            }}
          />
        </div>
      </div>
    </section>
  )
}
