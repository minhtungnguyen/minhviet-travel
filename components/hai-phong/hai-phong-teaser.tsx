import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import type { HaiPhongContent } from '@/lib/hai-phong/hai-phong-content'

/**
 * Homepage entry to the Hải Phòng chuyên đề (brief items 06 + 09): right
 * column of the consultation section. Text and images come from the same
 * CMS document as /kham-pha-hai-phong (teaser + the three routes), so the
 * homepage never repeats the page's full copy.
 */
export function HaiPhongTeaser({ teaser, routes }: Pick<HaiPhongContent, 'teaser' | 'routes'>) {
  const pagePath = teaser.cta.href.split('#')[0]

  return (
    <div>
      <p className="eyebrow text-[11px] font-semibold text-mv-gold-deep">{teaser.eyebrow}</p>

      <Link
        href={teaser.cta.href}
        className="group relative mt-4 block overflow-hidden rounded-2xl shadow-soft-lg focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-mv-sky-cyan/60"
      >
        <div className="relative aspect-[4/5] w-full sm:aspect-video">
          <Image
            src={teaser.image.src}
            alt={teaser.image.alt}
            fill
            sizes="(min-width: 1024px) 54vw, 100vw"
            className="object-cover transition-transform duration-mv-slow ease-mv-standard group-hover:scale-[1.03]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-mv-deep-navy/90 via-mv-deep-navy/35 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8">
            <h2 className="max-w-lg text-balance font-display text-2xl font-bold leading-tight text-white sm:text-3xl">
              {teaser.title}
            </h2>
            <p className="mt-2 max-w-lg text-pretty text-sm leading-relaxed text-white/85 sm:text-base">{teaser.description}</p>
          </div>
        </div>
      </Link>

      <ul className="mt-4 grid grid-cols-3 gap-2.5 sm:gap-4">
        {routes.items.slice(0, 3).map((route) => (
          <li key={route.id}>
            <Link
              href={`${pagePath}#${route.id}`}
              className="group block overflow-hidden rounded-xl bg-white shadow-soft ring-1 ring-mv-border-soft transition-shadow hover:shadow-soft-lg"
            >
              <div className="relative aspect-[4/3] w-full">
                <Image src={route.image.src} alt={route.image.alt} fill sizes="(min-width: 1024px) 17vw, 33vw" className="object-cover transition-transform duration-mv-slow group-hover:scale-[1.05]" />
              </div>
              <p className="flex items-center justify-between gap-1 px-2.5 py-2 text-xs font-semibold leading-snug text-mv-deep-navy sm:px-3.5 sm:py-3 sm:text-sm">
                {route.title}
                <ArrowUpRight className="hidden size-4 shrink-0 text-mv-journey-blue sm:block" />
              </p>
            </Link>
          </li>
        ))}
      </ul>

      <Link
        href={teaser.cta.href}
        className="mt-5 inline-flex items-center gap-2 rounded-full bg-mv-journey-blue px-5 py-3 text-sm font-semibold text-white shadow-soft transition-colors hover:bg-mv-deep-navy"
      >
        {teaser.cta.label}
        <ArrowRight className="size-4" />
      </Link>
    </div>
  )
}
