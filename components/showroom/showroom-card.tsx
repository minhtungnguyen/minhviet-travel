import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, MapPin } from 'lucide-react'
import type { ShowroomItem } from '@/modules/showroom/schemas/showroom.schema'

/**
 * One card for both showrooms. Shows what a visitor needs to decide to
 * open the page (photo, class, name, two or three facts) and never a
 * price: the next step is always the detail page or a quote request.
 */
export function ShowroomCard({ item, href, areaName }: { item: ShowroomItem; href: string; areaName?: string }) {
  const cover = item.gallery[0]
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-mv-border-soft bg-white shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-soft-lg">
      <Link href={href} className="relative block aspect-[4/3] overflow-hidden bg-mv-mist-blue">
        {cover && (
          <Image
            src={cover.src}
            alt={cover.alt}
            fill
            sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 92vw"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />
        )}
        {item.classLabel && (
          <span className="absolute top-3 left-3 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-mv-deep-navy shadow-sm">
            {item.classLabel}
          </span>
        )}
        {cover?.illustrative && (
          <span className="absolute right-3 bottom-3 rounded bg-black/45 px-2 py-0.5 text-[10px] text-white">Ảnh minh họa</span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-5">
        {areaName && (
          <p className="flex items-center gap-1.5 text-xs font-medium text-mv-journey-blue">
            <MapPin className="size-3.5" /> {areaName}
          </p>
        )}
        <h3 className="mt-2 font-display text-lg font-bold leading-snug text-mv-deep-navy">
          <Link href={href} className="transition-colors hover:text-mv-journey-blue">
            {item.name}
          </Link>
        </h3>
        {item.tagline && <p className="mt-1 text-sm text-muted-foreground">{item.tagline}</p>}
        <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-foreground/80">{item.summary}</p>

        {item.amenities.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-1.5">
            {item.amenities.slice(0, 3).map((amenity) => (
              <li key={amenity} className="rounded-full bg-mv-ice-blue px-2.5 py-1 text-[11px] text-mv-deep-navy/80">
                {amenity}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-auto flex items-center justify-between gap-3 pt-5">
          <Link
            href={href}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-mv-journey-blue hover:underline"
          >
            Xem chi tiết <ArrowRight className="size-4" />
          </Link>
          <Link
            href={`${href}#bao-gia`}
            className="rounded-full bg-gold/15 px-3.5 py-1.5 text-xs font-semibold text-[#8a6420] transition-colors hover:bg-gold/25"
          >
            Nhận báo giá
          </Link>
        </div>
      </div>
    </article>
  )
}
