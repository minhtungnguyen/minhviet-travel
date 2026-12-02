import { UserCheck, Network, HeartHandshake, Wallet, Radio, LifeBuoy, ClipboardCheck } from 'lucide-react'
import { getHomepageContent } from '@/lib/cms/client'
import { SectionHeader } from '@/components/mv/section'
import { Reveal } from '@/components/mv/reveal'
import { VerifiedStat } from '@/components/homepage/verified-stat'
import type { CustomTourContent } from '@/lib/custom-tour/custom-tour-content'

const ICONS = [UserCheck, Network, HeartHandshake, Wallet, Radio, LifeBuoy, ClipboardCheck]

/**
 * Every number here is pulled from the same CMS content homepage already
 * renders (`hero.proofStat`, `enterpriseMice.proofStat`, `trustStrip.stats`)
 * — reused, not invented, so there is exactly one source of truth and no
 * risk of this page quietly drifting from the homepage's verified figures.
 */
export async function CapabilitySection({ content }: { content: CustomTourContent['capability'] }) {
  const { hero, enterpriseMice, trustStrip } = await getHomepageContent()
  const stats = [hero.proofStat, enterpriseMice.proofStat, trustStrip.stats[0]].filter(Boolean)

  return (
    <section className="section-py-md border-t border-mv-border-soft bg-mv-deep-navy">
      <div className="container-mv">
        <SectionHeader
          eyebrow={content.eyebrow}
          title={content.title}
          onDark
          className="max-w-2xl"
        />

        {stats.length > 0 && (
          <div className="mt-8 grid grid-cols-2 gap-x-8 gap-y-6 border-b border-white/10 pb-8 sm:grid-cols-3">
            {stats.map((stat) => (
              <VerifiedStat key={stat.id} stat={stat} onDark />
            ))}
          </div>
        )}

        <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {content.points.map((c, i) => {
            const Icon = ICONS[i % ICONS.length]
            return (
              <Reveal key={c.title} delay={(i % 4) * 60}>
                <div className="h-full rounded-2xl border border-white/10 bg-white/5 p-5">
                  <span className="grid size-10 place-items-center rounded-xl bg-white/10 text-mv-sky-cyan">
                    <Icon className="size-5" strokeWidth={1.75} />
                  </span>
                  <h3 className="mt-4 font-display text-base font-bold text-paper">{c.title}</h3>
                  <p className="mt-1.5 text-pretty text-sm leading-relaxed text-paper/65">{c.description}</p>
                </div>
              </Reveal>
            )
          })}
        </div>
      </div>
    </section>
  )
}
