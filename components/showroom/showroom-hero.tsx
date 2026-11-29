import Image from 'next/image'
import Link from 'next/link'
import { ChevronRight, MessageCircle, Phone } from 'lucide-react'
import { SHOWROOM_HOTLINE_DISPLAY, SHOWROOM_HOTLINE_TEL, SHOWROOM_ZALO_URL } from '@/lib/showroom/showroom-config'

/**
 * Bright hero (white to ice-blue, photo on the right) instead of the dark
 * full-bleed PageHero: the person wants the site to feel light, like
 * minhvietbooking.com. Area chips jump to each section of the listing.
 */
export function ShowroomHero({
  eyebrow,
  title,
  description,
  image,
  breadcrumb,
  anchors,
}: {
  eyebrow: string
  title: string
  description: string
  image: string
  breadcrumb: string
  anchors: { id: string; label: string; count: number }[]
}) {
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-white via-mv-ice-blue to-mv-mist-blue">
      <div className="absolute -top-24 -right-24 size-[420px] rounded-full bg-mv-sky-cyan/10 blur-3xl" aria-hidden />
      <div className="container-mv relative grid gap-10 pt-36 pb-14 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:gap-14 lg:pt-60 lg:pb-20">
        <div>
          <nav className="flex items-center gap-1.5 text-xs text-muted-foreground" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-mv-journey-blue">
              Trang chủ
            </Link>
            <ChevronRight className="size-3.5" />
            <span className="text-mv-deep-navy">{breadcrumb}</span>
          </nav>
          <p className="mt-6 flex items-center gap-3 text-xs font-semibold tracking-[0.18em] text-[#a57a2c] uppercase">
            <span className="h-px w-10 bg-gold" />
            {eyebrow}
          </p>
          <h1 className="mt-4 max-w-xl text-balance font-display text-3xl font-extrabold leading-tight text-mv-deep-navy sm:text-4xl lg:text-[2.75rem]">
            {title}
          </h1>
          <p className="mt-5 max-w-xl text-pretty text-base leading-relaxed text-foreground/75">{description}</p>

          <div className="mt-7 flex flex-wrap gap-3">
            <a
              href="#bao-gia"
              className="inline-flex h-12 items-center rounded-full bg-mv-journey-blue px-6 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-royal"
            >
              Nhận báo giá
            </a>
            <a
              href={SHOWROOM_ZALO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-12 items-center gap-2 rounded-full border border-mv-journey-blue/30 bg-white px-5 text-sm font-semibold text-mv-journey-blue hover:border-mv-journey-blue"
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
                    className="inline-flex items-center gap-2 rounded-full border border-mv-border-soft bg-white px-4 py-2 text-sm text-mv-deep-navy shadow-sm transition-colors hover:border-mv-journey-blue hover:text-mv-journey-blue"
                  >
                    {anchor.label}
                    <span className="rounded-full bg-mv-mist-blue px-2 text-xs text-mv-journey-blue">{anchor.count}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="relative aspect-[4/3] overflow-hidden rounded-3xl shadow-soft-lg ring-8 ring-white">
          <Image src={image} alt="" fill priority sizes="(min-width: 1024px) 45vw, 92vw" className="object-cover" />
        </div>
      </div>
    </section>
  )
}
