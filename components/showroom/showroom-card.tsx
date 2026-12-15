import { SafeImage as Image } from '@/components/showroom/safe-image'
import Link from 'next/link'
import { ArrowRight, MapPin } from 'lucide-react'
import type { ShowroomItem } from '@/modules/showroom/schemas/showroom.schema'
import { SHOWROOM_THEME } from '@/lib/showroom/showroom-theme'
import { cn } from '@/lib/utils'
import type { PublicProductTag } from '@/lib/product-tags/product-ref'
import { PopularityBadge } from '@/components/product-tags/popularity-badge'
import { SUITABLE_FOR_LABELS, cardFactsLine, propertyLabel } from '@/lib/showroom/hotel-spec'

/**
 * One card for both showrooms. Shows what a visitor needs to decide to
 * open the page (photo, class, name, two or three facts) and never a
 * price: the next step is always the detail page or a quote request.
 */
export function ShowroomCard({ item, href, areaName, popularity }: { item: ShowroomItem; href: string; areaName?: string; popularity?: PublicProductTag }) {
  const cover = item.gallery[0]
  const theme = SHOWROOM_THEME[item.kind]
  const isHotel = item.kind === 'HOTEL'
  // Hotels: "Resort 5 sao" from the spec card (stars only with a source), else the old free-text label.
  const badge = (isHotel && propertyLabel(item)) || item.classLabel
  const factsLine = isHotel && item.spec ? cardFactsLine(item.spec) : null
  const chips = isHotel && item.spec?.suitableFor.length ? item.spec.suitableFor.slice(0, 3).map((key) => SUITABLE_FOR_LABELS[key]) : item.amenities.slice(0, 3)
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-3xl bg-white shadow-soft ring-1 ring-black/5 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl">
      <Link href={href} className="relative block aspect-[4/3] overflow-hidden bg-mv-mist-blue after:absolute after:inset-x-0 after:bottom-0 after:h-1/3 after:bg-gradient-to-t after:from-black/30 after:to-transparent">
        {cover && (
          <Image
            fallbackSrc={item.kind === 'HOTEL' ? '/images/combo/hotel-room.jpg' : '/images/combo/ha-long-cruise.jpg'}
            src={cover.src}
            alt={cover.alt}
            fill
            sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 92vw"
            className="object-cover transition-transform duration-700 group-hover:scale-110"
          />
        )}
        {badge && (
          <span className="absolute top-3 left-3 z-10 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-mv-deep-navy shadow-sm backdrop-blur">
            {badge}
          </span>
        )}
        {popularity && <PopularityBadge tag={popularity} className="absolute top-3 right-3 z-10" />}
        {cover?.illustrative && (
          <span className="absolute right-3 bottom-3 z-10 rounded bg-black/45 px-2 py-0.5 text-[10px] text-white">Ảnh minh họa</span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-5">
        {areaName && (
          <p className={cn('flex items-center gap-1.5 text-xs font-semibold', theme.accent)}>
            <MapPin className="size-3.5" /> {areaName}
          </p>
        )}
        <h3 className="mt-2 font-display text-lg font-bold leading-snug text-mv-deep-navy">
          <Link href={href} className={cn('transition-colors', item.kind === 'CRUISE' ? 'hover:text-cyan-700' : 'hover:text-orange-700')}>
            {item.name}
          </Link>
        </h3>
        {item.tagline && <p className="mt-1 text-sm text-muted-foreground">{item.tagline}</p>}
        {factsLine && <p className="mt-1 text-sm font-medium text-mv-deep-navy/70">{factsLine}</p>}
        <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-foreground/80">{item.summary}</p>

        {chips.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-1.5">
            {chips.map((amenity) => (
              <li key={amenity} className={cn('rounded-full px-2.5 py-1 text-[11px] font-medium', theme.chip)}>
                {amenity}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-auto flex items-center justify-between gap-3 pt-5">
          <Link
            href={href}
            className={cn('inline-flex items-center gap-1.5 text-sm font-semibold hover:underline', theme.accent)}
          >
            Xem chi tiết <ArrowRight className="size-4" />
          </Link>
          <Link
            href={`${href}#bao-gia`}
            className={cn('rounded-full px-4 py-2 text-xs font-semibold transition-all', theme.cta)}
          >
            Nhận báo giá
          </Link>
        </div>
      </div>
    </article>
  )
}
