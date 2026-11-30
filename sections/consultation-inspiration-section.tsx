import { getHomepageContent } from '@/lib/cms/client'
import { ConsultationTabs } from '@/components/homepage/consultation-tabs'
import { TravelInspirationHub } from '@/components/homepage/travel-inspiration-hub'
import { asideToInspiration } from '@/lib/inspiration/aside-to-inspiration'

/**
 * Homepage consultation section: the lead form (left, brief item 09) and a
 * right column edited in Admin → Nội dung trang → Trang chủ → "Cột phải
 * khối tư vấn". Below `lg` it is one column with the form first.
 */
export async function ConsultationInspirationSection() {
  const { finalCta, consultationAside } = await getHomepageContent()

  return (
    <section id="lead-form" className="scroll-mt-20 bg-gradient-mv-consultation py-16 lg:py-20">
      <div className="container-mv">
        <div className="grid gap-10 lg:grid-cols-[0.46fr_0.54fr] lg:items-start lg:gap-9 [&>*]:min-w-0">
          <ConsultationTabs content={finalCta} serviceOptions={finalCta.corporate.serviceOptions} homepageFields />
          <TravelInspirationHub {...asideToInspiration(consultationAside)} />
        </div>
      </div>
    </section>
  )
}
