import { ArrowUpRight, Phone } from 'lucide-react'
import { Reveal } from '@/components/mv/reveal'
import { MVButton } from '@/components/mv/mv-button'
import { HotlineButton } from '@/components/site/site-info-text'
import type { CustomTourContent } from '@/lib/custom-tour/custom-tour-content'

export function CustomTourFinalCta({ content }: { content: CustomTourContent['finalCta'] }) {
  return (
    <section className="border-t border-mv-border-soft bg-gradient-mv-consultation py-16 lg:py-20">
      <div className="container-mv">
        <Reveal className="mx-auto max-w-2xl text-center">
          <h2 className="text-balance font-display text-3xl font-bold leading-tight text-white sm:text-4xl">
            {content.title}
          </h2>
          <p className="mt-4 text-pretty text-base leading-relaxed text-white/78 sm:text-lg">{content.description}</p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <MVButton href={content.primaryCta.href} variant="gold" size="lg">
              {content.primaryCta.label} <ArrowUpRight className="size-5" />
            </MVButton>
            <HotlineButton variant="outline-light" size="lg">
              <Phone className="size-4" /> {content.hotlineLabel}
            </HotlineButton>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
