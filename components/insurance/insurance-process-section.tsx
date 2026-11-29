import { ArrowRight, LifeBuoy, Phone } from 'lucide-react'
import { SectionTitle, StepList, ctaPrimary } from '@/components/service-page/service-ui'
import { insuranceBuySteps, insuranceClaimSteps } from '@/lib/insurance/insurance-service-content'

/** How to buy through Minh Việt, and what to do if something happens abroad. */
export function InsuranceProcessSection({ providerHotline }: { providerHotline: string }) {
  return (
    <section className="section-py-lg bg-white">
      <div className="container-mv grid gap-12 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <SectionTitle eyebrow="Quy trình" title="Mua bảo hiểm trong 4 bước" />
          <div className="mt-8">
            <StepList steps={insuranceBuySteps} />
          </div>
          <a href="#insurance-calculator" className={`${ctaPrimary} mt-8`}>
            Tính phí ngay
            <ArrowRight className="size-5" aria-hidden />
          </a>
        </div>

        <div className="self-start rounded-3xl bg-gradient-to-br from-[#e6f5ff] to-[#f5fbff] p-6 ring-1 ring-mv-border-soft sm:p-8">
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-mv-journey-blue">Khi gặp sự cố</p>
          <h3 className="mt-2 font-display text-2xl font-bold text-mv-deep-navy">Cần bồi thường thì làm gì?</h3>
          <ol className="mt-6 space-y-3">
            {insuranceClaimSteps.map((step, index) => (
              <li key={step.title} className="flex gap-3 rounded-2xl bg-white px-4 py-3 shadow-sm">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-mv-mist-blue font-display font-bold text-mv-journey-blue">
                  {index + 1}
                </span>
                <span>
                  <span className="block text-sm font-semibold text-mv-deep-navy">{step.title}</span>
                  <span className="mt-0.5 block text-sm leading-relaxed text-mv-slate">{step.text}</span>
                </span>
              </li>
            ))}
          </ol>
          <a
            href={`tel:${providerHotline.replace(/\s/g, '')}`}
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-mv-brand-blue shadow-sm ring-1 ring-mv-border-soft"
          >
            <Phone className="size-4" aria-hidden />
            Tổng đài CSKH DBV {providerHotline}
          </a>
          <p className="mt-4 flex items-start gap-2 text-sm text-mv-slate">
            <LifeBuoy className="mt-0.5 size-4 shrink-0 text-mv-journey-blue" aria-hidden />
            Quyền lợi và điểm loại trừ theo quy tắc bảo hiểm của DBV ghi trên hợp đồng. Hãy đọc kỹ trước khi mua.
          </p>
        </div>
      </div>
    </section>
  )
}
