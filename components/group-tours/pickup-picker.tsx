'use client'

import { useEffect, useState } from 'react'
import { CircleCheck, Clock3, Info, MapPin, MessageCircle, Phone } from 'lucide-react'
import { PICKUP_ICONS } from '@/components/group-tours/pickup-icons'
import { usePickupChoice } from '@/components/group-tours/use-pickup-choice'
import { DEPARTURE_PICKED_EVENT, type DeparturePickedDetail } from '@/components/group-tours/group-tour-quote-tabs'
import { useSiteInfo } from '@/components/site/site-info-provider'
import { formatDate, formatVnd } from '@/lib/group-tours/derive'
import {
  fillPickupText,
  groupByRoute,
  hasPriceDifference,
  isUnclearPlace,
  isUnclearPrice,
  isUnclearTime,
  needsContact,
  pickupPlaceLine,
  pickupPriceLine,
  pickupTimeLine,
  priceAtPickup,
  type GuestPrices,
  type PickupText,
  type PriceRow,
  type PublicPickup,
} from '@/lib/group-tour-pickups/public'
import { cn } from '@/lib/utils'

function PricePill({ pickup, text, comparing }: { pickup: PublicPickup; text: PickupText; comparing: boolean }) {
  return (
    <span
      className={cn(
        'shrink-0 rounded-full px-3 py-1 text-xs font-bold tabular-nums',
        pickup.adjustType === 'DISCOUNT'
          ? 'bg-emerald-50 text-emerald-800'
          : pickup.adjustType === 'NONE'
            ? 'bg-muted text-foreground/70'
            : 'bg-mv-cream text-mv-deep-navy ring-1 ring-mv-gold/30',
      )}
    >
      {pickupPriceLine(pickup, text, comparing)}
    </span>
  )
}

function PriceBox({ label, row, unchanged }: { label: string; row: PriceRow; unchanged: string }) {
  if (row.total === undefined && !row.note) return null
  const changed = row.delta !== 0
  return (
    <div className="rounded-2xl bg-white p-3.5 ring-1 ring-black/5">
      <p className="text-xs text-muted-foreground">{label}</p>
      {row.total !== undefined ? (
        <p className="font-display text-xl font-extrabold text-mv-offer-red tabular-nums">{formatVnd(row.total)}</p>
      ) : (
        <p className="mt-0.5 text-sm font-semibold text-mv-deep-navy">{row.note}</p>
      )}
      <p className="text-xs text-foreground/70 tabular-nums">
        {changed ? (
          <>
            {row.base !== undefined && `${formatVnd(row.base)} `}
            {row.delta > 0 ? '+' : '–'} {formatVnd(Math.abs(row.delta))}
          </>
        ) : (
          unchanged
        )}
      </p>
    </div>
  )
}

/**
 * "Điểm đón và giờ đón" on the tour page: every point in route order, with
 * the price of the chosen date recalculated for the chosen point.
 */
export function PickupPicker({
  pickups,
  text,
  next,
  byOption,
}: {
  pickups: PublicPickup[]
  text: PickupText
  /** Nearest departure and its price, shown until the visitor picks a date. */
  next?: { date: string; prices?: GuestPrices }
  /** The price depends on the hotel class or package in the table above. */
  byOption: boolean
}) {
  const site = useSiteInfo()
  const [chosenId, choose] = usePickupChoice(pickups)
  const [picked, setPicked] = useState<{ date: string; prices?: GuestPrices }>()

  useEffect(() => {
    const onDate = (event: Event) => {
      const { date, prices } = (event as CustomEvent<DeparturePickedDetail>).detail
      setPicked({ date, prices })
    }
    window.addEventListener(DEPARTURE_PICKED_EVENT, onDate)
    return () => window.removeEventListener(DEPARTURE_PICKED_EVENT, onDate)
  }, [])

  const comparing = hasPriceDifference(pickups)
  const allTicket = pickups.every((p) => p.timeMode === 'TICKET')
  const chosen = pickups.find((p) => p.id === chosenId)
  const departure = picked ?? next
  const groups = groupByRoute(pickups)
  const hint =
    pickups.length === 1
      ? text.hintSingle
      : allTicket
        ? fillPickupText(text.hintArrive, { area: [...new Set(pickups.map((p) => p.area.name))].join(', ') })
        : comparing
          ? text.hint
          : text.hintSingle

  const prices = chosen && departure?.prices ? priceAtPickup(departure.prices, chosen) : undefined
  // "Không đổi" only next to another price that did change (em bé khi người lớn được giảm).
  const unchanged = prices?.adult.delta ? text.unchanged : text.standardPrice
  const day = departure && formatDate(departure.date)
  const summary =
    chosen &&
    fillPickupText(picked ? text.summary : day ? text.summaryNext : text.summaryNoDate, {
      area: chosen.area.name,
      date: day ? `${day.weekday}, ${day.dmy}` : '',
    })

  const card = (p: PublicPickup, last: boolean) => {
    const Icon = PICKUP_ICONS[p.kind]
    const selected = p.id === chosenId
    const unclear = isUnclearPlace(p) && isUnclearTime(p)
    const onlyContact = isUnclearTime(p) && isUnclearPrice(p)
    return (
      <li key={p.id} className="relative pb-3 last:pb-0">
        {!last && <span aria-hidden className="absolute top-10 bottom-0 left-9 w-0.5 bg-mv-sky-cyan/40" />}
        <button
          type="button"
          aria-pressed={selected}
          onClick={() => choose(selected && pickups.length > 1 ? '' : p.id)}
          className={cn(
            'relative flex w-full gap-4 rounded-3xl bg-white p-4 text-left ring-1 transition-shadow',
            selected ? 'bg-mv-ice-blue ring-2 ring-mv-journey-blue' : 'ring-mv-border-soft hover:shadow-md hover:ring-mv-journey-blue',
          )}
        >
          <span
            className={cn(
              'flex size-10 shrink-0 items-center justify-center rounded-full',
              selected ? 'bg-mv-journey-blue text-white' : unclear ? 'border-2 border-dashed border-mv-gold bg-white text-mv-gold-deep' : 'bg-mv-ice-blue text-mv-royal',
            )}
          >
            <Icon className="size-5" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="min-w-0">
              <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span className="font-display text-lg font-bold text-mv-deep-navy">{p.area.name}</span>
                <span className="rounded-full bg-mv-cream px-2.5 py-0.5 text-xs font-semibold text-mv-gold-deep">{text.kinds[p.kind]}</span>
              </span>
              <span className="mt-0.5 block text-sm text-foreground/80">{pickupPlaceLine(p, text)}</span>
              {p.note && <span className="mt-0.5 block text-xs text-muted-foreground">{p.note}</span>}
              {p.dropoffNote && (
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {text.dropoffLabel}: {p.dropoffNote}
                </span>
              )}
            </span>
            <span className="flex flex-wrap items-center justify-between gap-2 sm:shrink-0 sm:justify-end sm:gap-4">
              <span className="flex items-center gap-1.5 text-sm font-bold text-mv-deep-navy tabular-nums">
                <Clock3 className="size-4 shrink-0 text-mv-journey-blue" />
                <span className="sr-only">{text.timeLabel}:</span>
                {pickupTimeLine(p, text)}
              </span>
              {/* Time and price both unknown: say "Liên hệ" once. */}
              {!onlyContact && <PricePill pickup={p} text={text} comparing={comparing} />}
            </span>
          </span>
        </button>
      </li>
    )
  }

  return (
    <section id="diem-don" className="scroll-mt-28">
      <h2 className="font-display text-2xl font-bold text-mv-deep-navy">{text.title}</h2>
      <p className="mt-1 mb-4 text-sm text-muted-foreground">{hint}</p>

      {groups.map((group) => (
        <div key={group.label ?? ''} className="mt-4 first-of-type:mt-0">
          {group.label && <h3 className="mb-2 font-display text-base font-bold text-mv-royal">{group.label}</h3>}
          <ul>{group.points.map((p, i) => card(p, i === group.points.length - 1))}</ul>
        </div>
      ))}

      {pickups.some(needsContact) && (
        <div className="mt-4 rounded-2xl bg-mv-cream px-4 py-3.5 ring-1 ring-mv-gold/30">
          <p className="flex gap-2 text-sm leading-relaxed text-mv-deep-navy">
            <Info className="mt-0.5 size-4 shrink-0 text-mv-gold-deep" /> {text.contactNote}
          </p>
          <div className="mt-3 flex flex-wrap gap-2 text-sm">
            <a href={`tel:${site.hotline.tel}`} className="inline-flex items-center gap-1.5 rounded-full bg-mv-journey-blue px-4 py-2 font-semibold text-white hover:bg-mv-royal">
              <Phone className="size-4" /> {text.callLabel} {site.hotline.display}
            </a>
            <a
              href={site.zaloChatUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 font-semibold text-mv-deep-navy ring-1 ring-mv-border-soft hover:ring-mv-journey-blue"
            >
              <MessageCircle className="size-4" /> {text.zaloLabel}
            </a>
          </div>
        </div>
      )}
      {pickups.some((p) => p.timeMode === 'TICKET') && (
        <p className="mt-4 flex gap-2 rounded-2xl bg-mv-cream px-4 py-3.5 text-sm leading-relaxed text-mv-deep-navy">
          <Info className="mt-0.5 size-4 shrink-0 text-mv-gold-deep" /> {text.ticketNote}
        </p>
      )}

      {chosen && (
        <div aria-live="polite" className="mt-4 rounded-3xl bg-gradient-to-br from-mv-cream to-white p-4 ring-1 ring-mv-gold/40 sm:p-5">
          <p className="flex items-start gap-2 font-semibold text-mv-deep-navy">
            <CircleCheck className="mt-0.5 size-5 shrink-0 text-emerald-600" /> {summary}
          </p>
          {chosen.place?.mapUrl && (
            <a href={chosen.place.mapUrl} target="_blank" rel="noopener noreferrer" className="mt-1 ml-7 inline-flex items-center gap-1 text-sm font-semibold text-mv-journey-blue underline">
              <MapPin className="size-3.5" /> {text.mapLabel}
            </a>
          )}
          {prices?.adult.total !== undefined ? (
            <>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                <PriceBox label={text.adultLabel} row={prices.adult} unchanged={unchanged} />
                <PriceBox label={text.childLabel} row={prices.child} unchanged={unchanged} />
                <PriceBox label={text.infantLabel} row={prices.infant} unchanged={unchanged} />
              </div>
              {prices.groupDelta !== 0 && <p className="mt-2.5 text-sm font-semibold text-mv-deep-navy">{pickupPriceLine(chosen, text, comparing)}</p>}
            </>
          ) : (
            <p className="mt-2 text-sm text-foreground/80">
              {byOption ? text.priceByOption : text.priceNoDate}
              {(chosen.adjustType === 'SURCHARGE' || chosen.adjustType === 'DISCOUNT') && <strong className="ml-1">{pickupPriceLine(chosen, text, comparing)}.</strong>}
            </p>
          )}
          {isUnclearPrice(chosen) && <p className="mt-2.5 text-sm text-foreground/80">{fillPickupText(text.priceUnclear, { area: chosen.area.name })}</p>}
          <a
            href="#bao-gia"
            className="mt-4 flex items-center justify-center gap-2 rounded-2xl bg-mv-offer-red px-5 py-3 text-center font-semibold text-white shadow-md hover:opacity-95"
          >
            <MapPin className="size-4 shrink-0" /> {fillPickupText(text.button, { area: chosen.area.name })}
          </a>
        </div>
      )}
    </section>
  )
}
