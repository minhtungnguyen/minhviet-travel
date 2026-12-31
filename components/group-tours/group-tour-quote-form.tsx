import { getHomepageContent } from '@/lib/cms/client'
import { SectionHeading } from '@/components/homepage/section-heading'
import { GroupTourQuoteTabs } from '@/components/group-tours/group-tour-quote-tabs'
import type { GroupTourPageContent } from '@/lib/group-tours/cms-content'
import { getCmsPageContent } from '@/lib/cms/page-content'
import type { PublicPickup } from '@/lib/group-tour-pickups/public'
import type { GroupTourMarket } from '@/modules/group-tours/schemas/group-tour.schema'

const SERVICE_OPTION: Record<GroupTourMarket, { value: string; label: string }> = {
  INTERNATIONAL: { value: 'tour-ghep-quoc-te', label: 'Tour ghép Quốc tế' },
  DOMESTIC: { value: 'tour-ghep-trong-nuoc', label: 'Tour ghép trong nước' },
}

/**
 * The shared lead form (ConsultationTabs → submitLeadAction), tagged so a
 * lead says which tour and which departure date the visitor picked.
 */
export async function GroupTourQuoteForm({
  market,
  title,
  text,
  tourName,
  booking,
  pickups,
  askSeats,
}: {
  market: GroupTourMarket
  title: string
  text?: string
  tourName?: string
  /** Set when the tour has a price: the form then sends a hold request, not a quote request. */
  booking?: GroupTourPageContent['quote']['booking']
  /** The tour's pickup points: the form then has a "Điểm đón" box. */
  pickups?: PublicPickup[]
  askSeats?: boolean
}) {
  const [{ finalCta, coreServices }, page] = await Promise.all([
    getHomepageContent(),
    getCmsPageContent(market === 'INTERNATIONAL' ? 'tour-ghep-quoc-te' : 'tour-ghep-trong-nuoc'),
  ])
  const existing = coreServices.groups.flatMap((g) => g.services).map((s) => ({ value: s.id, label: s.title }))
  const option = SERVICE_OPTION[market]
  const serviceOptions = existing.some((o) => o.value === option.value) ? existing : [option, ...existing]

  return (
    <section id="bao-gia" className="scroll-mt-28 border-t border-mv-border-soft bg-gradient-mv-consultation py-14 lg:py-20">
      <div className="container-mv">
        <SectionHeading eyebrow={booking?.eyebrow ?? 'Nhận báo giá'} title={title} description={text} align="center" className="mx-auto max-w-xl" />
        <div className="mx-auto mt-10 max-w-xl">
          <GroupTourQuoteTabs
            content={finalCta}
            serviceOptions={serviceOptions}
            market={market}
            serviceValue={option.value}
            tourName={tourName}
            booking={booking}
            pickups={pickups}
            pickupText={page.pickup}
            askSeats={askSeats}
          />
        </div>
      </div>
    </section>
  )
}
