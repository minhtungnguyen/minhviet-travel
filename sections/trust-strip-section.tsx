import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { getHomepageContent } from '@/lib/cms/client'
import { VerifiedStat } from '@/components/homepage/verified-stat'
import { PartnerLogoStrip } from '@/components/partners/partner-logo-strip'
import { SEGMENT_ICONS } from '@/components/homepage/icon-map'
import { Reveal } from '@/components/homepage/reveal'

/**
 * Consolidates what used to be three separate, redundant sections
 * (EnterpriseTrustBar, WhyChoose, Partners) into one module — the
 * audit's "Redundant Components" finding. Every stat carries its
 * source/asOf citation via `VerifiedStat`.
 */
export async function TrustStripSection() {
  const { trustStrip } = await getHomepageContent()
  const { partners } = trustStrip

  return (
    <section className="section-py-sm border-b border-mv-border-soft bg-mv-cream">
      <div className="container-mv">
        <Reveal>
          <div className="max-w-3xl border-b border-mv-border-soft pb-5">
            <h2 className="text-balance font-display text-2xl font-bold leading-snug tracking-tight text-mv-deep-navy sm:text-3xl">
              {trustStrip.positioning.headline}
            </h2>
            <p className="mt-2 text-pretty leading-relaxed text-mv-slate">
              {trustStrip.positioning.description}
            </p>
          </div>
        </Reveal>

        <Reveal>
          <div className="mt-5 flex flex-col gap-4 border-b border-mv-border-soft pb-5 lg:flex-row lg:items-center lg:justify-between">
            <p className="eyebrow text-[11px] font-semibold text-mv-gold-deep">{trustStrip.eyebrow}</p>
            <ul className="flex flex-wrap gap-2.5">
              {trustStrip.segments.map((segment) => {
                const Icon = SEGMENT_ICONS[segment.icon]
                return (
                  <li
                    key={segment.id}
                    className="inline-flex items-center gap-2 rounded-full border border-mv-border-soft bg-mv-mist-blue px-3.5 py-1.5 text-xs font-semibold text-mv-deep-navy"
                  >
                    <Icon className="size-3.5 text-mv-journey-blue" strokeWidth={1.75} />
                    {segment.label}
                  </li>
                )
              })}
            </ul>
          </div>
        </Reveal>

        <div className="mt-6 grid grid-cols-2 gap-x-8 gap-y-6 sm:grid-cols-3">
          {trustStrip.stats.map((stat) => (
            <VerifiedStat key={stat.id} stat={stat} />
          ))}
        </div>

        <Reveal className="mt-8 rounded-3xl border border-mv-border-soft bg-white/70 p-4 sm:p-6 lg:p-8">
          <div className="mb-4 flex flex-col gap-1 sm:mb-6 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
            <div className="max-w-2xl">
              <p className="eyebrow text-[11px] font-semibold text-mv-gold-deep">{partners.eyebrow}</p>
              {partners.title && (
                <h3 className="mt-1 text-balance font-display text-lg font-bold leading-snug text-mv-deep-navy sm:text-xl">{partners.title}</h3>
              )}
              {partners.description && <p className="mt-1 text-pretty text-sm leading-relaxed text-mv-slate">{partners.description}</p>}
            </div>
            {partners.viewAll && (
              <Link
                href={partners.viewAll.href}
                className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-mv-journey-blue hover:underline"
              >
                {partners.viewAll.label} <ArrowRight className="size-4" />
              </Link>
            )}
          </div>
          <PartnerLogoStrip homeOnly layout={partners} label={partners.eyebrow} />
        </Reveal>
      </div>
    </section>
  )
}
