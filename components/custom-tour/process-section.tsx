import { ClipboardList, Target, Lightbulb, PenTool, Calculator, CheckCheck } from 'lucide-react'
import { SectionHeader } from '@/components/mv/section'
import { Reveal } from '@/components/mv/reveal'
import type { CustomTourContent } from '@/lib/custom-tour/custom-tour-content'

const ICONS = [ClipboardList, Target, Lightbulb, PenTool, Calculator, CheckCheck]


export function ProcessSection({ content }: { content: CustomTourContent['process'] }) {
  return (
    <section id="quy-trinh" className="section-py-md scroll-mt-20 border-t border-border bg-background">
      <div className="container-mv">
        <SectionHeader
          eyebrow={content.eyebrow}
          title={content.title}
          description={content.description || undefined}
          className="max-w-2xl"
        />

        <div className="relative mt-12 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {/* Subtle connecting line — desktop 3-col rows only, not a technical flowchart. */}
          <div className="pointer-events-none absolute inset-x-0 top-6 hidden border-t border-dashed border-mv-border-soft lg:block" aria-hidden />

          {content.steps.map((step, i) => {
            const Icon = ICONS[i % ICONS.length]
            return (
              <Reveal key={step.title} delay={i * 70}>
                <div className="relative flex flex-col gap-3">
                  <div className="flex items-center gap-3">
                    <span className="relative z-10 grid size-12 shrink-0 place-items-center rounded-full bg-mv-deep-navy text-paper shadow-soft">
                      <Icon className="size-5" strokeWidth={1.75} />
                    </span>
                    <span className="font-display text-2xl font-extrabold text-mv-border-soft">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-mv-deep-navy">{step.title}</h3>
                  <p className="text-pretty text-sm leading-relaxed text-mv-slate">{step.description}</p>
                </div>
              </Reveal>
            )
          })}
        </div>
      </div>
    </section>
  )
}
