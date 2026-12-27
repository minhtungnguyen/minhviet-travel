import Image from 'next/image'
import { ArrowUpRight, Clock } from 'lucide-react'
import { SectionHeader } from '@/components/mv/section'
import { Reveal } from '@/components/mv/reveal'
import { MVButton } from '@/components/mv/mv-button'
import type { CustomTourContent } from '@/lib/custom-tour/custom-tour-content'
import { MascotHeading } from '@/components/mascot/mascot-heading'
import { SampleProgramCard } from '@/components/custom-tour/sample-program-card'
import { SAMPLE_PROGRAMS_PATH, type SampleProgram, type SampleProgramsContent } from '@/lib/custom-tour/sample-programs-content'


/**
 * "Mẫu hành trình" on /tour-thiet-ke. When programs are pinned in Admin →
 * Nội dung trang → Chương trình mẫu tour đoàn, their cards are shown (with a
 * link to all of them); the hand-typed `items` are only the fallback.
 */
export function InspirationProgramsSection({
  content,
  library,
}: {
  content: CustomTourContent['inspiration']
  library?: { featured: SampleProgram[]; total: number; listing: SampleProgramsContent['listing'] }
}) {
  const useLibrary = Boolean(library && library.featured.length > 0)
  return (
    <section className="section-py-md border-t border-border bg-background">
      <div className="container-mv">
        <MascotHeading spot="spotCelebration">
          <SectionHeader
            eyebrow={content.eyebrow}
            title={content.title}
            description={content.description || undefined}
            className="max-w-2xl"
          />
        </MascotHeading>

        {useLibrary && library ? (
          <>
            <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {library.featured.map((p, i) => (
                <Reveal key={p.slug} delay={(i % 3) * 60}>
                  <SampleProgramCard program={p} priceNote={library.listing.priceNote} ctaLabel={library.listing.cardCta} />
                </Reveal>
              ))}
            </div>
            <div className="mt-8 text-center">
              <MVButton href={SAMPLE_PROGRAMS_PATH} variant="primary" size="lg">
                Xem tất cả {library.total} chương trình mẫu <ArrowUpRight className="size-5" />
              </MVButton>
            </div>
          </>
        ) : (
        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {content.items.map((s, i) => (
            <Reveal key={s.title} delay={(i % 3) * 60}>
              <article className="group flex h-full flex-col overflow-hidden rounded-2xl bg-card shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-soft-lg">
                <div className="relative aspect-[4/3] overflow-hidden">
                  <Image
                    src={s.image.src}
                    alt={s.image.alt}
                    fill
                    sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 90vw"
                    className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                  <span className="absolute bottom-4 left-4 flex items-center gap-1.5 rounded-full bg-deep/80 px-2.5 py-1 text-xs font-medium text-white backdrop-blur">
                    <Clock className="size-3.5" /> {s.duration}
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="font-display text-lg font-bold text-mv-deep-navy">{s.title}</h3>
                  <p className="mt-1.5 text-xs font-semibold uppercase tracking-wide text-mv-journey-blue">
                    {content.fitLabel} <span className="font-medium normal-case text-mv-slate">{s.fit}</span>
                  </p>
                  <p className="mt-2.5 flex-1 text-pretty text-sm leading-relaxed text-mv-slate">{s.highlight}</p>
                  <div className="mt-4 border-t border-border pt-4">
                    <MVButton href={s.cta.href} variant="outline" size="sm">
                      {s.cta.label} <ArrowUpRight className="size-4" />
                    </MVButton>
                  </div>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
        )}

        {content.note && <p className="mt-6 text-center text-sm text-mv-slate">{content.note}</p>}
      </div>
    </section>
  )
}
