import Link from 'next/link'
import { ArrowUpRight, Clock, Users } from 'lucide-react'
import { SampleProgramCover } from '@/components/custom-tour/sample-program-cover'
import { priceLine, sampleProgramPath, type ProgramCard, type SampleProgramsContent } from '@/lib/custom-tour/sample-programs-content'

/** Card for one sample program: photo (or region frame), duration, who it was made for, reference price when staff filled one. */
export function SampleProgramCard({
  program,
  listing,
  showRegion = true,
}: {
  program: ProgramCard
  listing: Pick<SampleProgramsContent['listing'], 'cardCta' | 'priceNote' | 'priceFromLabel' | 'priceUnit'>
  /** Off where every card is of the same region. */
  showRegion?: boolean
}) {
  const href = sampleProgramPath(program.slug)
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-3xl bg-white shadow-soft ring-1 ring-black/5 transition-all duration-300 hover:-translate-y-1 hover:shadow-soft-lg">
      <div className="relative">
        <SampleProgramCover
          program={program}
          sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 92vw"
          className="aspect-[4/3]"
          imageClassName="transition-transform duration-700 ease-out group-hover:scale-105"
        />
        {showRegion && (
          <span className="absolute top-3 left-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-bold text-mv-deep-navy shadow-sm backdrop-blur">
            {program.region}
          </span>
        )}
        <span className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-mv-deep-navy/85 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur">
          <Clock className="size-3.5" /> {program.duration}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        {program.themes.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {program.themes.slice(0, 3).map((t) => (
              <span key={t} className="rounded-full bg-mv-ice-blue px-2 py-0.5 text-[11px] font-semibold text-mv-journey-blue">
                {t}
              </span>
            ))}
          </div>
        )}
        <h3 className="mt-2.5 font-display text-lg leading-snug font-bold text-mv-deep-navy">
          <Link href={href} className="after:absolute after:inset-0">
            {program.title}
          </Link>
        </h3>
        <p className="mt-1 line-clamp-2 text-sm text-mv-slate">{program.route}</p>
        <p className="mt-3 flex items-start gap-1.5 text-xs text-foreground/75">
          <Users className="mt-0.5 size-3.5 shrink-0 text-mv-journey-blue" />
          <span className="min-w-0">
            {program.audiences.join(' · ')}
            {program.groupSize && <span className="line-clamp-1 text-mv-slate">{program.groupSize}</span>}
          </span>
        </p>
        <div className="mt-auto pt-4">
          <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
          <span className="text-sm font-bold text-mv-offer-red">{priceLine(program, listing)}</span>
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-mv-journey-blue group-hover:underline">
            {listing.cardCta} <ArrowUpRight className="size-4" />
          </span>
          </div>
        </div>
      </div>
    </article>
  )
}
