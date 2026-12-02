import Image from 'next/image'
import Link from 'next/link'
import { ArrowUpRight, ChevronRight } from 'lucide-react'
import { MVButton } from '@/components/mv/mv-button'
import type { Crumb } from '@/lib/site-menu/menu-breadcrumb'
import type { CustomTourContent } from '@/lib/custom-tour/custom-tour-content'

/**
 * Deliberately not `PageHero` — this is a conversion landing page, so it
 * keeps the eyebrow/CTA count to a minimum ("không quá nhiều badge" per
 * brief). Structurally it follows the same safe pattern as
 * `sections/hero-section.tsx`: a normal-flow content column with explicit
 * pt/pb, image as `absolute inset-0` behind it. Text and photo: Admin →
 * Nội dung trang → Tour thiết kế trọn gói. Breadcrumb (brief mục 16): the
 * middle level comes from the header menu.
 */
export function CustomTourHero({ hero, parent }: { hero: CustomTourContent['hero']; parent: Crumb | null }) {
  return (
    <section className="relative overflow-hidden bg-deep">
      <div className="absolute inset-0">
        <Image src={hero.image.src} alt={hero.image.alt} fill priority sizes="100vw" className="object-cover object-center" />
        <div className="absolute inset-0 bg-gradient-to-r from-deep/92 via-deep/70 to-deep/45" />
        <div className="absolute inset-0 bg-gradient-to-t from-deep via-transparent to-deep/40" />
      </div>
      <div className="container-mv relative flex flex-col justify-center pt-28 pb-14 sm:pt-32 lg:min-h-[680px] lg:pt-40 lg:pb-20">
        <nav className="mb-6 flex flex-wrap items-center gap-1.5 text-xs text-paper/55" aria-label="Breadcrumb">
          <Link href="/" className="transition-colors hover:text-paper">
            Trang chủ
          </Link>
          {parent && (
            <>
              <ChevronRight className="size-3.5" />
              <Link href={parent.href} className="transition-colors hover:text-paper">
                {parent.label}
              </Link>
            </>
          )}
          <ChevronRight className="size-3.5" />
          <span className="text-paper/90">Tour thiết kế trọn gói</span>
        </nav>
        <div className="max-w-2xl">
          <p className="eyebrow flex items-center gap-3 text-[11px] font-semibold text-mv-sky-cyan">
            <span className="h-px w-10 bg-mv-sky-cyan/50" />
            {hero.eyebrow}
          </p>
          <h1 className="mt-6 text-balance font-display text-4xl font-extrabold leading-[1.12] tracking-tight text-paper sm:text-5xl lg:text-[3.5rem]">
            {hero.title}
          </h1>
          <p className="mt-6 max-w-xl text-pretty text-lg leading-relaxed text-paper/85">{hero.lead}</p>
          {hero.body && <p className="mt-4 max-w-xl text-pretty text-base leading-relaxed text-paper/70">{hero.body}</p>}
          <div className="mt-9 flex flex-wrap items-center gap-4">
            <MVButton href={hero.primaryCta.href} variant="gold" size="lg">
              {hero.primaryCta.label} <ArrowUpRight className="size-5" />
            </MVButton>
            <MVButton href={hero.secondaryCta.href} variant="outline-light" size="lg">
              {hero.secondaryCta.label}
            </MVButton>
          </div>
        </div>
      </div>
    </section>
  )
}
