import { getInsuranceIcon } from '@/components/insurance/insurance-icon'
import { SectionTitle } from '@/components/service-page/service-ui'
import type { InsuranceLandingContent } from '@/types/insurance'

export function InsuranceWhyBuySection({ content }: { content: InsuranceLandingContent['whyBuy'] }) {
  return (
    <section className="section-py-lg bg-white">
      <div className="container-mv">
        <SectionTitle eyebrow={content.eyebrow} title={content.title} description={content.description} />
        <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {content.items.map((item, index) => {
            const Icon = getInsuranceIcon(item.icon)
            return (
              <li
                key={item.id}
                className="flex flex-col rounded-3xl border border-mv-border-soft bg-gradient-to-b from-mv-ice-blue to-white p-6 transition hover:-translate-y-1 hover:shadow-[0_20px_40px_-24px_rgb(22_119_210/0.45)]"
              >
                <div className="flex items-center justify-between">
                  <span className="flex size-12 items-center justify-center rounded-2xl bg-white text-mv-journey-blue shadow-sm ring-1 ring-mv-border-soft">
                    <Icon className="size-6" strokeWidth={1.75} aria-hidden />
                  </span>
                  <span className="font-display text-4xl font-extrabold text-mv-sky-cyan/25">0{index + 1}</span>
                </div>
                <h3 className="mt-5 text-lg font-bold text-mv-deep-navy">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-mv-slate">{item.description}</p>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
