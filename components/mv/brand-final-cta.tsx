import Image from 'next/image'
import { ArrowUpRight, Phone } from 'lucide-react'
import { Reveal } from '@/components/mv/reveal'
import { MVButton } from '@/components/mv/mv-button'
import { HotlineButton } from '@/components/site/site-info-text'

type Link = { label: string; href: string }

/**
 * Bright end-of-page call to action shared by /mice and /tour-thiet-ke.
 *
 * Replaces the old centred block that kept white text after
 * `bg-gradient-mv-consultation` was switched to cream (light palette
 * decision), which made the title, description and second button
 * unreadable. Everything here sits on light surfaces with dark text:
 * navy title on white (≈ 12:1), slate body (≈ 7:1), white on
 * offer-red button (≈ 4.9:1), royal outline button (≈ 7.5:1).
 *
 * All copy and the photo come from CMS (Admin → Nội dung trang →
 * "Lời kêu gọi cuối trang").
 */
export function BrandFinalCta({
  eyebrow,
  title,
  description,
  image,
  primaryCta,
  secondaryCta,
  hotlineLabel,
}: {
  eyebrow?: string
  title: string
  description: string
  image?: { src: string; alt: string }
  primaryCta: Link
  /** Second button to a CMS link; when absent, `hotlineLabel` calls the hotline from Cài đặt. */
  secondaryCta?: Link
  hotlineLabel?: string
}) {
  // tailwind-merge in MVButton lets these override the variant colours.
  const secondaryClass =
    'h-auto min-h-13 whitespace-normal py-3 text-center px-7 border-2 border-mv-royal bg-white text-mv-royal hover:bg-mv-royal hover:text-white'

  return (
    <section className="relative overflow-hidden border-t border-mv-border-soft bg-mv-cream py-14 lg:py-20">
      {/* soft brand glows: sky blue top-left, gold bottom-right */}
      <div aria-hidden className="pointer-events-none absolute -left-24 -top-24 size-80 rounded-full bg-mv-sky-cyan/20 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-28 -right-20 size-96 rounded-full bg-mv-gold-light/35 blur-3xl" />

      <div className="container-mv relative">
        <Reveal>
          <div className="grid overflow-hidden rounded-3xl bg-white shadow-[0_24px_60px_-20px_rgba(23,63,138,0.28)] ring-1 ring-mv-border-soft lg:grid-cols-[1.1fr_1fr]">
            {image?.src && (
              <div className="relative min-h-[220px] sm:min-h-[300px] lg:order-2 lg:min-h-[420px]">
                <Image
                  src={image.src}
                  alt={image.alt}
                  fill
                  sizes="(min-width: 1024px) 50vw, 100vw"
                  // Served as-is (no /_next/image): on production the optimised
                  // copy of this photo failed to load and only the alt text showed.
                  // The files are already web-sized webp, so nothing is lost.
                  unoptimized
                  className="object-cover"
                />
                {/* brand stripe under the photo on phones (the desktop stripe sits above the title) */}
                <div aria-hidden className="absolute bottom-0 left-0 h-1.5 w-full bg-gradient-to-r from-mv-sky-cyan via-mv-royal to-mv-gold lg:hidden" />
              </div>
            )}

            <div className="relative flex min-w-0 flex-col justify-center p-6 sm:p-10 lg:p-14">
              <div aria-hidden className="mb-5 hidden h-1.5 w-20 rounded-full bg-gradient-to-r from-mv-sky-cyan via-mv-royal to-mv-gold lg:block" />
              {eyebrow && (
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-mv-offer-red sm:text-sm">{eyebrow}</p>
              )}
              <h2 className="mt-3 text-balance font-display text-[1.75rem] font-bold leading-tight text-mv-royal-deep sm:text-4xl">
                {title}
              </h2>
              <p className="mt-4 max-w-xl text-pretty text-base leading-relaxed text-mv-slate sm:text-lg">{description}</p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <MVButton
                  href={primaryCta.href}
                  size="lg"
                  className="h-auto min-h-13 whitespace-normal rounded-xl px-7 py-3 text-center bg-mv-offer-red text-white shadow-lg shadow-mv-offer-red/25 hover:bg-[#b42318]"
                >
                  {primaryCta.label} <ArrowUpRight className="size-5" />
                </MVButton>
                {secondaryCta ? (
                  <MVButton href={secondaryCta.href} size="lg" className={`rounded-xl ${secondaryClass}`}>
                    <Phone className="size-4" /> {secondaryCta.label}
                  </MVButton>
                ) : hotlineLabel ? (
                  <HotlineButton size="lg" className={`rounded-xl ${secondaryClass}`}>
                    <Phone className="size-4" /> {hotlineLabel}
                  </HotlineButton>
                ) : null}
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
