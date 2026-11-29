import Image from 'next/image'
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
                className="group flex flex-col overflow-hidden rounded-3xl border border-mv-border-soft bg-white transition hover:-translate-y-1 hover:shadow-[0_20px_40px_-24px_rgb(22_119_210/0.45)]"
              >
                <div className="relative h-40 overflow-hidden bg-gradient-to-br from-mv-sky-cyan to-mv-journey-blue">
                  {item.image && (
                    <Image
                      src={item.image.src}
                      alt={item.image.alt}
                      fill
                      sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                      className="object-cover transition duration-700 group-hover:scale-105"
                    />
                  )}
                  <span className="absolute left-4 top-4 flex size-11 items-center justify-center rounded-2xl bg-white/95 text-mv-journey-blue shadow">
                    <Icon className="size-5" strokeWidth={1.75} aria-hidden />
                  </span>
                  <span className="absolute bottom-2 right-4 font-display text-4xl font-extrabold text-white/80 drop-shadow">{String(index + 1).padStart(2, '0')}</span>
                </div>
                <div className="p-6">
                  <h3 className="text-lg font-bold text-mv-deep-navy">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-mv-slate">{item.description}</p>
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
