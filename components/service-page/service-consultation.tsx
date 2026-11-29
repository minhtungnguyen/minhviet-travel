import { MessageCircle, Phone } from 'lucide-react'
import { ConsultationTabs } from '@/components/homepage/consultation-tabs'
import { getHomepageContent } from '@/lib/cms/client'
import { MV_HOTLINE_DISPLAY, MV_HOTLINE_TEL, MV_ZALO_HREF } from '@/lib/service-page/contact'

/**
 * "Nhận tư vấn" block: the site's real lead form (same CRM path as every
 * other landing page) on a bright blue panel, with Zalo and hotline beside it.
 */
export async function ServiceConsultation({
  id,
  title,
  description,
  service,
  prefill,
}: {
  id: string
  title: string
  description: string
  service: { value: string; label: string }
  prefill: { source: string; landingIntent: string; serviceType: string; aiContext?: string }
}) {
  const { coreServices, finalCta } = await getHomepageContent()
  const existing = coreServices.groups.flatMap((group) => group.services).map((s) => ({ value: s.id, label: s.title }))
  const serviceOptions = existing.some((o) => o.value === service.value) ? existing : [service, ...existing]

  return (
    <section id={id} className="section-py-lg scroll-mt-40 bg-white">
      <div className="container-mv">
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-mv-journey-blue to-[#1aa3dd] p-6 text-white sm:p-10 lg:p-12">
          <div aria-hidden className="absolute -right-16 -top-16 size-72 rounded-full bg-white/10" />
          <div aria-hidden className="absolute -bottom-24 left-1/3 size-56 rounded-full bg-white/10" />
          <div className="relative grid gap-10 lg:grid-cols-[1fr_1.15fr] lg:items-start">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.14em] text-white/80">Nhận tư vấn miễn phí</p>
              <h2 className="mt-2 font-display text-3xl font-bold leading-tight sm:text-4xl">{title}</h2>
              <p className="mt-3 max-w-md text-white/90">{description}</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row lg:flex-col xl:flex-row">
                <a
                  href={MV_ZALO_HREF}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-6 py-3.5 font-semibold text-mv-brand-blue transition hover:bg-mv-mist-blue"
                >
                  <MessageCircle className="size-5" aria-hidden />
                  Nhắn Zalo
                </a>
                <a
                  href={MV_HOTLINE_TEL}
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-white/60 px-6 py-3.5 font-semibold text-white transition hover:bg-white/10"
                >
                  <Phone className="size-5" aria-hidden />
                  Hotline {MV_HOTLINE_DISPLAY}
                </a>
              </div>
            </div>
            <div className="rounded-3xl bg-mv-deep-navy/25 p-4 backdrop-blur-sm sm:p-6">
              <ConsultationTabs
                content={finalCta}
                serviceOptions={serviceOptions}
                defaultTab="individual"
                prefill={{ ...prefill, defaultServiceInterest: service.value }}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
