import Image from 'next/image'
import { ArrowUpRight } from 'lucide-react'
import { SectionHeader } from '@/components/mv/section'
import { Reveal } from '@/components/mv/reveal'
import { MVButton } from '@/components/mv/mv-button'
import type { CustomTourContent } from '@/lib/custom-tour/custom-tour-content'
import { MascotHeading } from '@/components/mascot/mascot-heading'


export function ProgramTypesSection({ content }: { content: CustomTourContent['programTypes'] }) {
  return (
    <section className="section-py-md border-t border-mv-border-soft bg-mv-ice-blue">
      <div className="container-mv">
        <MascotHeading spot="spotCustomTour">
          <SectionHeader
            eyebrow={content.eyebrow}
            title={content.title}
            description={content.description || undefined}
            className="max-w-2xl"
          />
        </MascotHeading>

        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {content.items.map((p, i) => (
            <Reveal key={p.title} delay={(i % 3) * 60}>
              <article className="group flex h-full flex-col overflow-hidden rounded-2xl bg-card shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-soft-lg">
                <div className="relative aspect-[16/10] overflow-hidden">
                  <Image
                    src={p.image.src}
                    alt={p.image.alt}
                    fill
                    sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 90vw"
                    className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="font-display text-lg font-bold text-mv-deep-navy">{p.title}</h3>
                  <p className="mt-1.5 flex-1 text-pretty text-sm leading-relaxed text-mv-slate">{p.description}</p>
                  <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-mv-journey-blue">
                    {content.fitLabel} <span className="font-medium normal-case text-mv-slate">{p.fit}</span>
                  </p>
                  <div className="mt-4 border-t border-border pt-4">
                    <MVButton href={p.cta.href} variant="outline" size="sm">
                      {p.cta.label} <ArrowUpRight className="size-4" />
                    </MVButton>
                  </div>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
