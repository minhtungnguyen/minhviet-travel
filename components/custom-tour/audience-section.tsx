import { Building2, Landmark, Home, Users, GraduationCap, Handshake, Gem } from 'lucide-react'
import { SectionHeader } from '@/components/mv/section'
import { Reveal } from '@/components/mv/reveal'
import type { CustomTourContent } from '@/lib/custom-tour/custom-tour-content'

const ICONS = [Building2, Landmark, Home, Users, GraduationCap, Handshake, Gem]


export function AudienceSection({ content }: { content: CustomTourContent['audiences'] }) {
  return (
    <section className="section-py-md border-t border-border bg-background">
      <div className="container-mv">
        <SectionHeader
          eyebrow={content.eyebrow}
          title={content.title}
          description={content.description || undefined}
          className="max-w-2xl"
        />

        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {content.items.map((a, i) => {
            const Icon = ICONS[i % ICONS.length]
            return (
              <Reveal key={a.title} delay={i * 60}>
                <div className="group flex h-full flex-col gap-4 rounded-2xl border border-mv-border-soft bg-card p-6 transition-all duration-mv-normal hover:-translate-y-0.5 hover:border-mv-sky-cyan hover:shadow-soft-lg">
                  <span className="grid size-12 place-items-center rounded-xl bg-mv-mist-blue text-mv-journey-blue transition-colors group-hover:bg-mv-journey-blue group-hover:text-white">
                    <Icon className="size-6" strokeWidth={1.75} />
                  </span>
                  <div>
                    <h3 className="font-display text-base font-bold text-mv-deep-navy">{a.title}</h3>
                    <p className="mt-1.5 text-pretty text-sm leading-relaxed text-mv-slate">{a.description}</p>
                  </div>
                </div>
              </Reveal>
            )
          })}
        </div>
      </div>
    </section>
  )
}
