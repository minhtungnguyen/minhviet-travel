import { SafeImage as Image } from '@/components/showroom/safe-image'
import Link from 'next/link'
import { ChevronRight, MessageCircle, Phone } from 'lucide-react'
import { SHOWROOM_HOTLINE_DISPLAY, SHOWROOM_HOTLINE_TEL, SHOWROOM_ZALO_URL } from '@/lib/showroom/showroom-config'
import type { ShowroomTheme } from '@/lib/showroom/showroom-theme'
import { cn } from '@/lib/utils'

export interface HeroPhoto {
  src: string
  alt: string
  href?: string
  label?: string
}

/**
 * Bright, photo-led hero: a colour wash that matches the service on the
 * left, and a mosaic of real product photos on the right so the first
 * screen already shows the ships or hotels. Area chips jump to each section.
 */
export function ShowroomHero({
  eyebrow,
  title,
  description,
  photos,
  breadcrumb,
  anchors,
  stats,
  theme,
}: {
  eyebrow: string
  title: string
  description: string
  photos: HeroPhoto[]
  breadcrumb: string
  anchors: { id: string; label: string; count?: number }[]
  stats: { value: string; label: string }[]
  theme: ShowroomTheme
}) {
  const [main, ...rest] = photos
  const side = rest.slice(0, 3)
  return (
    <section className={cn('relative overflow-hidden', theme.heroBg)}>
      <div className={cn('absolute -top-32 -right-20 size-[520px] rounded-full blur-3xl', theme.glowA)} aria-hidden />
      <div className={cn('absolute -bottom-40 -left-24 size-[420px] rounded-full blur-3xl', theme.glowB)} aria-hidden />
      <div className="container-mv relative grid gap-10 pt-36 pb-14 lg:grid-cols-[1fr_1.1fr] lg:items-center lg:gap-12 lg:pt-60 lg:pb-20">
        <div>
          <nav className="flex items-center gap-1.5 text-xs text-muted-foreground" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-mv-journey-blue">
              Trang chủ
            </Link>
            <ChevronRight className="size-3.5" />
            <span className="text-mv-deep-navy">{breadcrumb}</span>
          </nav>
          <p className={cn('mt-6 flex items-center gap-3 text-xs font-semibold tracking-[0.18em] uppercase', theme.eyebrow)}>
            <span className={cn('h-0.5 w-10 rounded-full', theme.eyebrowLine)} />
            {eyebrow}
          </p>
          <h1 className="mt-4 max-w-xl text-balance font-display text-3xl font-extrabold leading-tight text-mv-deep-navy sm:text-4xl lg:text-[2.85rem]">
            {title}
          </h1>
          <p className="mt-5 max-w-xl text-pretty text-base leading-relaxed text-foreground/75">{description}</p>

          {stats.length > 0 && (
            <dl className="mt-7 flex flex-wrap gap-x-8 gap-y-3">
              {stats.map((stat) => (
                <div key={stat.label}>
                  <dt className="sr-only">{stat.label}</dt>
                  <dd className={cn('font-display text-3xl font-extrabold', theme.stat)}>{stat.value}</dd>
                  <dd className="text-xs text-muted-foreground">{stat.label}</dd>
                </div>
              ))}
            </dl>
          )}

          <div className="mt-7 flex flex-wrap gap-3">
            <a href="#bao-gia" className={cn('inline-flex h-12 items-center rounded-full px-7 text-sm font-semibold transition-all', theme.cta)}>
              Nhận báo giá
            </a>
            <a
              href={SHOWROOM_ZALO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={cn('inline-flex h-12 items-center gap-2 rounded-full border bg-white px-5 text-sm font-semibold', theme.ctaOutline)}
            >
              <MessageCircle className="size-4" /> Zalo
            </a>
            <a
              href={SHOWROOM_HOTLINE_TEL}
              className="inline-flex h-12 items-center gap-2 rounded-full px-3 text-sm font-semibold text-mv-deep-navy hover:text-mv-journey-blue"
            >
              <Phone className="size-4" /> {SHOWROOM_HOTLINE_DISPLAY}
            </a>
          </div>

          {anchors.length > 0 && (
            <ul className="mt-8 flex flex-wrap gap-2" aria-label="Khu vực">
              {anchors.map((anchor) => (
                <li key={anchor.id}>
                  <a
                    href={`#${anchor.id}`}
                    className="inline-flex items-center gap-2 rounded-full bg-white/90 px-4 py-2 text-sm text-mv-deep-navy shadow-sm ring-1 ring-black/5 backdrop-blur transition-all hover:-translate-y-0.5 hover:shadow-md"
                  >
                    {anchor.label}
                    {anchor.count ? <span className={cn('rounded-full px-2 text-xs font-semibold', theme.chip)}>{anchor.count}</span> : null}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        {main && (
          <div
            className="order-first grid h-[300px] grid-cols-3 gap-2.5 sm:h-[440px] sm:gap-3 lg:order-none lg:h-[520px]"
            style={{ gridTemplateRows: `repeat(${Math.max(side.length, 1)}, minmax(0, 1fr))` }}
          >
            <MosaicTile photo={main} className={cn('row-span-full', side.length > 0 ? 'col-span-2' : 'col-span-3')} priority sizes="(min-width: 1024px) 34vw, 62vw" />
            {side.map((photo) => (
              <MosaicTile key={photo.src} photo={photo} sizes="(min-width: 1024px) 17vw, 31vw" />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

function MosaicTile({ photo, className, priority, sizes }: { photo: HeroPhoto; className?: string; priority?: boolean; sizes: string }) {
  const content = (
    <>
      <Image src={photo.src} alt={photo.alt} fill priority={priority} sizes={sizes} className="object-cover transition-transform duration-700 group-hover:scale-105" />
      {photo.label && (
        <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 to-transparent px-3 pt-8 pb-2.5 text-xs font-semibold text-white sm:text-sm">
          {photo.label}
        </span>
      )}
    </>
  )
  const classes = cn('group relative overflow-hidden rounded-2xl shadow-lg ring-4 ring-white', className)
  return photo.href ? (
    <Link href={photo.href} className={classes}>
      {content}
    </Link>
  ) : (
    <div className={classes}>{content}</div>
  )
}
