import Image from 'next/image'
import { Calculator, CheckCircle2, Phone, ShieldCheck } from 'lucide-react'
import { Breadcrumb, SkyBackdrop, ctaPrimary, ctaSecondary } from '@/components/service-page/service-ui'
import { MV_HOTLINE_DISPLAY, MV_HOTLINE_TEL } from '@/lib/service-page/contact'
import { formatVnd } from '@/lib/flight/flight-format'
import type { InsuranceHeroContent } from '@/types/insurance'

/**
 * Bright sky hero, same look as /ve-may-bay and /visa. Brand rule kept:
 * no hospital/accident imagery and no countdown/urgency in this section.
 * The photo is still a real Minh Việt destination photo used as a
 * placeholder until a "family on a safe trip" photo is sourced.
 */
/** `minPremiumVnd` is read from the DBV rate table, so the badge never drifts from the calculator. */
export function InsuranceHero({ content, minPremiumVnd }: { content: InsuranceHeroContent; minPremiumVnd: number }) {
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-[#dff2ff] via-[#f0f9ff] to-white">
      <SkyBackdrop />
      <div className="container-mv relative grid items-center gap-12 pb-16 pt-36 lg:grid-cols-[1.05fr_1fr] lg:pb-24 lg:pt-52">
        <div>
          <Breadcrumb current="Bảo hiểm du lịch" />
          {content.eyebrow && (
            <p className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-mv-journey-blue shadow-sm ring-1 ring-mv-journey-blue/15">
              <ShieldCheck className="size-4" aria-hidden />
              {content.eyebrow}
            </p>
          )}
          <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.1] text-mv-deep-navy sm:text-5xl lg:text-[3.2rem]">
            {content.headline}
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-mv-slate">{content.subheadline}</p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <a href={content.primaryCta.href} className={ctaPrimary}>
              <Calculator className="size-5" aria-hidden />
              {content.primaryCta.label}
            </a>
            <a href={MV_HOTLINE_TEL} className={ctaSecondary}>
              <Phone className="size-5" aria-hidden />
              Gọi {MV_HOTLINE_DISPLAY}
            </a>
          </div>

          <ul className="mt-8 grid gap-2 sm:grid-cols-2">
            {content.trustSignals.map((signal) => (
              <li key={signal} className="flex items-center gap-2 text-sm font-medium text-mv-deep-navy">
                <CheckCircle2 className="size-4 shrink-0 text-mv-sky-cyan" aria-hidden />
                {signal}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative mx-auto w-full max-w-xl lg:max-w-none">
          <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem] shadow-[0_30px_60px_-20px_rgb(22_119_210/0.35)] ring-8 ring-white">
            <Image
              src={content.heroImage.src}
              alt={content.heroImage.alt}
              fill
              priority
              sizes="(min-width: 1024px) 560px, 100vw"
              className="object-cover"
            />
          </div>
          <div className="absolute -top-5 right-3 flex items-center gap-3 rounded-2xl bg-white/95 px-4 py-3 shadow-lg backdrop-blur sm:-right-6">
            <span className="flex size-10 items-center justify-center rounded-full bg-mv-ticket-orange/10 text-mv-ticket-orange">
              <ShieldCheck className="size-5" aria-hidden />
            </span>
            <span className="leading-tight">
              <span className="block text-xs text-mv-slate">{content.priceBadgeCaption}</span>
              <span className="block font-display text-lg font-bold text-mv-deep-navy">{formatVnd(minPremiumVnd)}/người</span>
            </span>
          </div>
          <div className="absolute -bottom-6 left-4 hidden items-center gap-2 rounded-full bg-mv-journey-blue px-4 py-2 text-sm font-semibold text-white shadow-lg sm:flex">
            <Phone className="size-4" aria-hidden />
            {content.helpBadge}
          </div>
        </div>
      </div>
    </section>
  )
}
