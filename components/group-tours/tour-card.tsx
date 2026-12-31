import Link from 'next/link'
import type { PublicProductTag } from '@/lib/product-tags/product-ref'
import { PopularityBadge } from '@/components/product-tags/popularity-badge'
import { CalendarDays, Gift, Hotel, MapPin, Plane, Repeat, TrainFront, Bus, Ship, UtensilsCrossed, type LucideIcon } from 'lucide-react'
import { FastFerryIcon, HighSpeedTrainIcon, SleeperBusIcon, SpeedboatIcon } from '@/components/group-tours/transport-icons'
import { SafeImage as Image } from '@/components/showroom/safe-image'
import {
  DEPARTURE_STATUS_LABELS,
  durationLabel,
  formatDate,
  formatMillions,
  hotelLabel,
  TRANSPORT_LABELS,
  type TourCardModel,
} from '@/lib/group-tours/derive'
import type { TransportMode } from '@/modules/group-tours/schemas/group-tour.schema'
import type { GroupTourPageContent } from '@/lib/group-tours/cms-content'
import { cn } from '@/lib/utils'

export const TRANSPORT_ICONS: Record<TransportMode, LucideIcon> = {
  FLIGHT: Plane,
  TRAIN: TrainFront,
  HIGH_SPEED_TRAIN: HighSpeedTrainIcon,
  BUS: Bus,
  SLEEPER_BUS: SleeperBusIcon,
  CRUISE: Ship,
  FAST_FERRY: FastFerryIcon,
  SPEEDBOAT: SpeedboatIcon,
}

const FALLBACK_IMAGE = '/images/combo/airplane-window.jpg'

/**
 * One tour on the listing and the homepage: photo, price from, the next
 * dates and the facts people filter on (days, airline, hotel class).
 * Plain component (no hooks) so both server sections and the client
 * listing can render it.
 */
/** Only the client listing passes this: the "So sánh" tick under the price (bước D1). */
export type TourCardCompare = { checked: boolean; disabled: boolean; onToggle: () => void; text: GroupTourPageContent['compare'] }

export function TourCard({
  tour,
  priority = false,
  className,
  compare,
  popularity,
  pickupNote,
  showFeatured = true,
}: {
  tour: TourCardModel
  priority?: boolean
  className?: string
  compare?: TourCardCompare
  /** Real-data tag (migrations/0070), shown top-right; "Nổi bật" moves under it. */
  popularity?: PublicProductTag
  /** Listing filtered by an area whose time and place are not known yet. */
  pickupNote?: string
  /** Homepage: only its first cards show the "Nổi bật" badge. */
  showFeatured?: boolean
}) {
  const featured = tour.isFeatured && showFeatured
  const clearAreas = tour.pickupAreas.filter((a) => a.clear).map((a) => a.name)
  const unclearAreas = tour.pickupAreas.filter((a) => !a.clear).map((a) => a.name)
  const compareTipId = compare && !compare.checked && !compare.disabled ? `so-sanh-${tour.id}` : undefined
  const next = tour.departures.slice(0, 4)
  const more = tour.departures.length - next.length
  const hotel = hotelLabel(tour.hotelStarsMin, tour.hotelStarsMax)
  const [mode, ...otherModes] = tour.transportModes
  const ModeIcon = mode ? TRANSPORT_ICONS[mode] : Plane
  const lowSeats = tour.departures.find((d) => d.status === 'LIMITED')

  return (
    <article
      className={cn(
        'group relative flex h-full flex-col rounded-3xl bg-white shadow-soft ring-1 ring-black/5 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl',
        // The compare tooltip hangs below the card, so keep it above the next row.
        compare && 'hover:z-10 has-[:focus-visible]:z-10',
        className,
      )}
    >
      <Link href={tour.href} className="relative block aspect-[4/3] overflow-hidden rounded-t-3xl bg-mv-mist-blue">
        <Image
          src={tour.image?.src ?? FALLBACK_IMAGE}
          fallbackSrc={FALLBACK_IMAGE}
          alt={tour.image?.alt ?? tour.name}
          fill
          priority={priority}
          sizes="(min-width: 1280px) 25vw, (min-width: 1024px) 30vw, (min-width: 640px) 45vw, 92vw"
          className="object-cover transition-transform duration-700 group-hover:scale-110"
        />
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/60 to-transparent" aria-hidden />
        <span className="absolute top-3 left-3 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-mv-deep-navy shadow-sm">
          {durationLabel(tour.durationDays, tour.durationNights)}
        </span>
        {(popularity || featured) && (
          <div className="absolute top-3 right-3 flex flex-col items-end gap-1.5">
            {popularity && <PopularityBadge tag={popularity} />}
            {featured && <span className="rounded-full bg-mv-offer-red px-3 py-1 text-xs font-bold text-white shadow-sm">Nổi bật</span>}
          </div>
        )}
        <p className="absolute bottom-3 left-3 flex items-center gap-1.5 text-sm font-semibold text-white drop-shadow">
          <MapPin className="size-4" /> {tour.countries.join(' · ') || tour.region}
        </p>
        {tour.perks?.gift && (
          <span className="absolute top-12 left-3 inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-mv-gold-light to-mv-gold px-3 py-1 text-xs font-bold text-mv-deep-navy shadow-md ring-2 ring-white/70">
            <Gift className="size-3.5" /> {tour.perks.gift.badge}
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-display text-lg leading-snug font-bold text-mv-deep-navy">
          <Link href={tour.href} className="transition-colors hover:text-mv-journey-blue">
            {tour.name}
          </Link>
        </h3>
        {tour.tourCode && <p className="mt-1 text-xs font-semibold text-muted-foreground">Mã tour: {tour.tourCode}</p>}
        {tour.route && <p className="mt-1 line-clamp-1 text-sm text-muted-foreground">{tour.route}</p>}

        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-foreground/75">
          <li className="flex items-center gap-1.5">
            <ModeIcon className="size-3.5 text-mv-journey-blue" />
            {tour.carrier ?? (mode ? TRANSPORT_LABELS[mode] : 'Máy bay')}
            {otherModes.map((m) => {
              const Icon = TRANSPORT_ICONS[m]
              return (
                <span key={m} title={TRANSPORT_LABELS[m]}>
                  <Icon className="size-3.5 text-mv-journey-blue" aria-hidden />
                  <span className="sr-only">, {TRANSPORT_LABELS[m]}</span>
                </span>
              )
            })}
          </li>
          {hotel && (
            <li className="flex items-center gap-1.5">
              <Hotel className="size-3.5 text-mv-journey-blue" /> {hotel}
            </li>
          )}
          {tour.perks?.meals && (
            <li className="flex items-center gap-1.5">
              <UtensilsCrossed className="size-3.5 text-mv-journey-blue" /> {tour.perks.meals}
            </li>
          )}
        </ul>
        {tour.pickupAreas.length > 0 && (
          <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-foreground/85">
            <MapPin className="mt-0.5 size-3.5 shrink-0 text-mv-offer-red" />
            <span>
              <strong className="text-mv-deep-navy">{tour.pickupText.label}:</strong> {clearAreas.join(', ')}
              {unclearAreas.length > 0 && (
                <span className="text-muted-foreground">
                  {clearAreas.length > 0 && ' · '}
                  {unclearAreas.join(', ')} ({tour.pickupText.unclear})
                </span>
              )}
            </span>
          </p>
        )}
        {pickupNote && <p className="mt-2 rounded-xl bg-mv-cream px-3 py-2 text-xs font-semibold text-mv-deep-navy">{pickupNote}</p>}

        {tour.perks?.gift && (
          <p className="mt-3 flex items-start gap-2 rounded-xl bg-mv-cream px-3 py-2 text-xs font-semibold text-mv-deep-navy ring-1 ring-mv-gold/40">
            <Gift className="mt-0.5 size-3.5 shrink-0 text-mv-gold-deep" />
            <span className="line-clamp-2">
              {tour.perks.gift.title}
              {tour.perks.gift.more > 0 && <span className="font-normal text-muted-foreground"> (+{tour.perks.gift.more})</span>}
            </span>
          </p>
        )}

        <div className="mt-4 pb-5">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-mv-deep-navy">
            <CalendarDays className="size-3.5 text-mv-gold-deep" /> Khởi hành
          </p>
          {tour.recurrence && (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
              <Repeat className="size-3.5" /> {tour.recurrence.label}
            </p>
          )}
          {next.length > 0 ? (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {next.map((d) => (
                <li
                  key={d.date}
                  title={d.status === 'OPEN' && tour.askSeats ? tour.askSeats : DEPARTURE_STATUS_LABELS[d.status]}
                  className={cn(
                    'rounded-lg px-2 py-1 text-xs font-semibold tabular-nums',
                    d.status === 'FULL'
                      ? 'bg-mv-soldout-bg text-mv-soldout-text line-through'
                      : d.status === 'LIMITED'
                        ? 'bg-mv-limited-bg text-mv-limited-text'
                        : 'bg-mv-ice-blue text-mv-royal',
                  )}
                >
                  {formatDate(d.date).dm}
                </li>
              ))}
              {more > 0 && <li className="rounded-lg bg-muted px-2 py-1 text-xs font-semibold text-muted-foreground">+{more} ngày</li>}
            </ul>
          ) : tour.recurrence ? null : (
            <p className="mt-2 text-xs text-muted-foreground">Đang cập nhật lịch mới</p>
          )}
          {lowSeats && <p className="mt-2 text-xs font-semibold text-mv-limited-text">Ngày {formatDate(lowSeats.date).dm} sắp đầy chỗ</p>}
        </div>

        <div className="mt-auto flex items-end justify-between gap-3 border-t border-mv-border-soft pt-4">
          <div>
            {tour.priceFrom ? (
              <>
                <p className="text-[11px] font-medium text-muted-foreground uppercase">Giá từ</p>
                <p className="font-display text-2xl leading-none font-extrabold text-mv-offer-red tabular-nums">
                  {formatMillions(tour.priceFrom)}
                </p>
              </>
            ) : (
              <p className="font-display text-base font-bold text-mv-deep-navy">Liên hệ báo giá</p>
            )}
            {tour.askSeats && <p className="mt-1.5 text-xs font-semibold text-mv-royal">{tour.askSeats}</p>}
          </div>
          <Link
            href={tour.href}
            className="rounded-full bg-mv-journey-blue px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-mv-royal"
          >
            Xem lịch
          </Link>
        </div>
        {compare && (
          <label
            className={cn(
              'group/compare relative mt-3 flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold ring-1 transition-colors',
              compare.checked ? 'bg-mv-ice-blue text-mv-royal ring-mv-journey-blue' : 'text-mv-deep-navy ring-mv-border-soft hover:bg-mv-cream',
              compare.disabled && !compare.checked && 'cursor-not-allowed bg-muted text-xs text-muted-foreground hover:bg-muted',
            )}
          >
            <input
              type="checkbox"
              className="size-4 shrink-0 accent-mv-journey-blue"
              aria-describedby={compareTipId}
              checked={compare.checked}
              disabled={compare.disabled && !compare.checked}
              onChange={compare.onToggle}
            />
            {compare.checked ? compare.text.checkedLabel : compare.disabled ? compare.text.fullLabel : compare.text.label}
            {compareTipId && (
              <span
                id={compareTipId}
                role="tooltip"
                className="pointer-events-none invisible absolute inset-x-0 top-full z-10 mt-2 rounded-xl bg-mv-deep-navy px-3 py-2 text-xs leading-relaxed font-medium text-white opacity-0 shadow-lg transition-opacity group-hover/compare:visible group-hover/compare:opacity-100 group-has-[:focus-visible]/compare:visible group-has-[:focus-visible]/compare:opacity-100"
              >
                {compare.text.tooltip}
              </span>
            )}
          </label>
        )}
      </div>
    </article>
  )
}
