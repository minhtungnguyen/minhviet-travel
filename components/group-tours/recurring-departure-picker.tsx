'use client'

import { useState } from 'react'
import { ArrowRight, CalendarDays, Repeat } from 'lucide-react'
import { DEPARTURE_PICKED_EVENT, type DeparturePickedDetail } from '@/components/group-tours/group-tour-quote-tabs'
import type { GroupTourPageContent } from '@/lib/group-tours/cms-content'
import { DateRequest } from '@/components/group-tours/date-request'
import { addDays, formatDate, formatVnd, recurrenceRunsOn } from '@/lib/group-tours/derive'
import type { GuestPrices } from '@/lib/group-tour-pickups/public'
import type { GroupTourRecurrence } from '@/modules/group-tours/schemas/group-tour.schema'
import { cn } from '@/lib/utils'

const priceText = (amount?: number, note?: string) => (amount ? formatVnd(amount) : note)

/**
 * Daily / weekly tours: the pattern, its price, the next few dates as quick
 * picks and a date field for any other day the pattern runs. Picking a date
 * fills the quote form, same as the dated calendar.
 */
export function RecurringDeparturePicker({
  recurrence,
  label,
  quickDates,
  today,
  maxDate,
  specialDates,
  prices,
  spanDays,
  fallbackFrom,
  quote,
  ask = false,
  answers = {},
  zaloHref,
}: {
  recurrence: GroupTourRecurrence
  label: string
  quickDates: string[]
  today: string
  maxDate: string
  /** Dated departures (Tết, holidays) priced separately below. */
  specialDates: { date: string; priced: boolean; prices?: GuestPrices; ask?: boolean; full?: boolean }[]
  /** Price of an ordinary day, for the pickup block. */
  prices?: GuestPrices
  /** Days from leaving to coming back (tripSpanDays). */
  spanDays: number
  /** "Giá từ" when the price depends on the hotel class (table below). */
  fallbackFrom?: number
  quote: GroupTourPageContent['quote']
  /** The supplier must be asked for seats, unless `answers` knows the day. */
  ask?: boolean
  answers?: Record<string, 'OPEN' | 'FULL'>
  zaloHref: string
}) {
  const [picked, setPicked] = useState<string>()
  const [error, setError] = useState<string>()
  const specialOf = (date?: string) => specialDates.find((s) => s.date === date)
  // A holiday has its own price (or none yet); any other day uses the tour's.
  const pickedPriced = specialOf(picked)?.priced ?? Boolean(recurrence.priceAdult || fallbackFrom)
  const isFull = (date: string) => specialOf(date)?.full ?? (ask && answers[date] === 'FULL')
  const asks = (date: string) => specialOf(date)?.ask ?? (ask && !specialOf(date) && !answers[date])
  const child = priceText(recurrence.priceChild, recurrence.priceChildNote)
  const infant = priceText(recurrence.priceInfant, recurrence.priceInfantNote)

  const pick = (date: string) => {
    if (!date) return
    if (date < today || date > maxDate || !recurrenceRunsOn(recurrence, date)) {
      setError(`Tour không khởi hành ngày ${formatDate(date).dmy}. Lịch: ${label.toLowerCase()}.`)
      return
    }
    if (isFull(date)) {
      setError(`Ngày ${formatDate(date).dmy} đã hết chỗ. Vui lòng chọn ngày khác.`)
      return
    }
    setError(undefined)
    setPicked(date)
    const f = formatDate(date)
    const special = Boolean(specialOf(date))
    const price = !special && recurrence.priceAdult ? ` (${formatVnd(recurrence.priceAdult)})` : ''
    window.dispatchEvent(new CustomEvent<DeparturePickedDetail>(DEPARTURE_PICKED_EVENT, { detail: { label: `${f.weekday}, ${f.dmy}${price}`, date, ask: asks(date), prices: special ? specialOf(date)?.prices : prices } }))
  }

  return (
    <div className="rounded-3xl bg-gradient-to-br from-emerald-50 via-white to-mv-ice-blue p-5 ring-1 ring-emerald-100 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold text-white">
            <Repeat className="size-3.5" /> {label}
          </p>
          <p className="mt-3 font-display text-3xl font-extrabold text-mv-offer-red tabular-nums">
            {recurrence.priceAdult ? (
              formatVnd(recurrence.priceAdult)
            ) : fallbackFrom ? (
              <>
                <span className="mr-1.5 text-sm font-semibold text-muted-foreground">Giá từ</span>
                {formatVnd(fallbackFrom)}
              </>
            ) : (
              <span className="text-xl text-mv-deep-navy">Liên hệ báo giá</span>
            )}
          </p>
          {(recurrence.priceAdult || fallbackFrom) && (
            <p className="text-xs text-muted-foreground">{recurrence.priceAdult ? 'mỗi người lớn' : 'mỗi người lớn, tùy lựa chọn (bảng bên dưới)'}</p>
          )}
          {(child || infant) && (
            <p className="mt-1 text-sm text-foreground/75">
              {child && <>Trẻ em: {child}</>}
              {child && infant && ' · '}
              {infant && <>Em bé: {infant}</>}
            </p>
          )}
          {recurrence.singleSupplement && <p className="text-sm text-foreground/75">Phụ thu: +{formatVnd(recurrence.singleSupplement)}</p>}
          {ask && <p className="mt-2 inline-flex rounded-full bg-mv-ice-blue px-2.5 py-1 text-xs font-bold text-mv-royal">{quote.ask.label}</p>}
          {recurrence.note && <p className="mt-2 text-sm font-medium text-mv-gold-deep">{recurrence.note}</p>}
        </div>
        <label className="w-full sm:w-auto">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-mv-deep-navy">
            <CalendarDays className="size-3.5" /> Chọn ngày khác
          </span>
          <input
            type="date"
            min={today}
            max={maxDate}
            value={picked ?? ''}
            onChange={(e) => pick(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-mv-border-soft bg-white px-3 py-2.5 text-sm text-mv-deep-navy sm:w-52"
          />
        </label>
      </div>

      {quickDates.length > 0 && (
        <>
          <p className="mt-5 text-xs font-semibold text-muted-foreground">Ngày gần nhất</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {quickDates.filter((date) => !isFull(date)).map((date) => {
              const f = formatDate(date)
              const selected = picked === date
              return (
                <li key={date}>
                  <button
                    type="button"
                    onClick={() => pick(date)}
                    aria-pressed={selected}
                    className={cn(
                      'flex flex-col items-center rounded-xl px-3 py-1.5 text-mv-royal ring-1 transition-all',
                      selected ? 'bg-mv-journey-blue text-white ring-mv-journey-blue shadow-md' : 'bg-white ring-mv-border-soft hover:ring-mv-journey-blue',
                    )}
                  >
                    <span className="text-[10px] font-semibold uppercase">{f.weekday}</span>
                    <span className="text-sm font-extrabold tabular-nums">{f.dm}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </>
      )}

      {error && <p className="mt-3 text-sm font-medium text-mv-offer-red">{error}</p>}
      {picked && (
        <>
          <p className="mt-3 text-sm text-foreground/75">
            {formatDate(picked).dmy} <ArrowRight className="inline size-3" /> {formatDate(addDays(picked, spanDays)).dmy}
            {specialOf(picked) && ' · Ngày lễ, giá riêng ở bảng bên dưới'}
          </p>
          <DateRequest quote={quote} date={picked} priced={pickedPriced} ask={asks(picked)} zaloHref={zaloHref} className="mt-3" />
        </>
      )}
    </div>
  )
}
