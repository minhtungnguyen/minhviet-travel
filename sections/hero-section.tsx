import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { getHomepageContent } from '@/lib/cms/client'
import { Button } from '@/components/ui/button'
import { VerifiedStat } from '@/components/homepage/verified-stat'
import { HeroVideoRotator } from '@/components/homepage/hero-video-rotator'

/** `size="lg"` shrinks to 36px from `sm:` up; the hero's two main buttons stay large. */
const CTA_SIZE = 'h-12 px-6 sm:h-12 sm:px-6 sm:text-base'

/**
 * Everything needed to establish trust within the first viewport lives
 * here: identity, one sourced proof point, and the two paths the rest
 * of the page is organized around (bespoke design vs. ready-made tours)
 * — no scrolling required (Goal: trust in under 5 seconds).
 */
export async function HeroSection() {
  const { hero } = await getHomepageContent()

  return (
    <section className="relative overflow-hidden bg-mv-royal-deep">
      <div className="absolute inset-0">
        <HeroVideoRotator scenes={hero.scenes} />
        {/* Rest of the site is white-dominant now — the hero is the one
            section allowed to stay a dark "stage" for the video, so the
            overlay only needs to be strong enough for text legibility.
            Sprint UI-02: navy-blue tinted (Journey Blue tail) instead of
            a flat near-black fade, so the footage keeps its own color. */}
        <div className="absolute inset-0 bg-gradient-mv-hero" />
      </div>

      {/* lg:pt-[13rem] clears the fixed 185px header on computers. */}
      <div className="container-mv relative flex flex-col justify-center pt-28 pb-14 sm:pt-32 lg:min-h-[760px] lg:pt-[13rem] lg:pb-16">
        <div className="max-w-[720px]">
          <p className="eyebrow flex items-center gap-3 text-[11px] font-semibold text-mv-gold-light">
            <span className="h-px w-10 bg-mv-gold-light/60" />
            {hero.eyebrow}
          </p>

          <h1 className="mt-4 text-balance font-display text-3xl font-extrabold leading-[1.18] tracking-tight text-paper sm:text-4xl lg:text-[3.25rem] xl:text-[3.75rem]">
            {hero.headline} <span className="text-gradient-gold">{hero.headlineAccent}</span>
          </h1>

          <p className="mt-4 max-w-xl text-pretty text-base leading-relaxed text-paper/90 sm:text-lg">
            {hero.subhead}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3 sm:gap-4">
            <Button variant="journey" size="lg" className={CTA_SIZE} render={<Link href={hero.primaryCta.href} />}>
              {hero.primaryCta.label} <ArrowUpRight className="size-5" />
            </Button>
            <Button
              variant="outline-light"
              size="lg"
              className={CTA_SIZE}
              render={<Link href={hero.secondaryCta.href} />}
            >
              {hero.secondaryCta.label}
            </Button>
          </div>

          <div className="mt-10 max-w-xs border-t border-paper/15 pt-6">
            <VerifiedStat stat={hero.proofStat} onDark />
          </div>
        </div>
      </div>
    </section>
  )
}
