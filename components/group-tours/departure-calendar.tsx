'use client'

import { useState } from 'react'
import { ArrowRight, CalendarDays } from 'lucide-react'
import { DEPARTURE_PICKED_EVENT, type DeparturePickedDetail } from '@/components/group-tours/group-tour-quote-tabs'
import type { GroupTourPageContent } from '@/lib/group-tours/cms-content'
import { dateButtonText } from '@/lib/group-tours/quote-labels'
import { DEPARTURE_STATUS_LABELS, formatDate, formatVnd, monthLabel } from '@/lib/group-tours/derive'
import type { DepartureStatus } from '@/modules/group-tours/schemas/group-tour.schema'
import { cn } from '@/lib/utils'

export interface CalendarDeparture {
  date: string
  returnDate: string
  priceAdult?: number
  priceChild?: number
  priceChildNote?: string
  priceInfant?: number
  priceInfantNote?: string
  singleSupplement?: number
  seatsAvailable?: number
  status: DepartureStatus
  note?: string
}

const priceText = (amount?: number, note?: string) => (amount ? formatVnd(amount) : note)

/**
 * Every upcoming date, one tab per month (as many months as the data has),
 * compact enough for a phone. Picking a date fills the quote form below.
 */
export function DepartureCalendar({
  months,
  quote,
}: {
  months: { month: string; items: CalendarDeparture[] }[]
  quote: GroupTourPageContent['quote']
}) {
  const [active, setActive] = useState(months[0]?.month)
  const [picked, setPicked] = useState<string>()
  const pickedPriced = months.some((m) => m.items.some((d) => d.date === picked && d.priceAdult))
  const current = months.find((m) => m.month === active) ?? months[0]

  if (!current) {
    return (
      <div className="rounded-3xl border border-dashed border-mv-border-soft bg-white p-6 text-center text-sm text-muted-foreground">
        Lịch khởi hành mới đang được cập nhật. Gửi yêu cầu để tư vấn viên báo ngày gần nhất.
      </div>
    )
  }

  const pick = (d: CalendarDeparture) => {
    if (d.status === 'FULL') return
    setPicked(d.date)
    const f = formatDate(d.date)
    const label = `${f.weekday}, ${f.dmy}${d.priceAdult ? ` (${formatVnd(d.priceAdult)})` : ''}`
    window.dispatchEvent(
      new CustomEvent<DeparturePickedDetail>(DEPARTURE_PICKED_EVENT, {
        detail: {
          label,
          date: d.date,
          ...(d.priceAdult && { prices: { adult: d.priceAdult, child: d.priceChild, childNote: d.priceChildNote, infant: d.priceInfant, infantNote: d.priceInfantNote } }),
        },
      }),
    )
  }

  return (
    <div>
      <div role="tablist" aria-label="Chọn tháng khởi hành" className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {months.map((m) => (
          <button
            key={m.month}
            role="tab"
            type="button"
            aria-selected={m.month === current.month}
            onClick={() => setActive(m.month)}
            className={cn(
              'shrink-0 rounded-2xl px-4 py-2 text-sm font-bold transition-colors',
              m.month === current.month ? 'bg-mv-journey-blue text-white shadow-sm' : 'bg-white text-mv-deep-navy ring-1 ring-mv-border-soft hover:ring-mv-journey-blue',
            )}
          >
            {monthLabel(m.month)}
            <span className={cn('ml-1.5 text-xs font-medium', m.month === current.month ? 'text-white/80' : 'text-muted-foreground')}>
              {m.items.length} ngày
            </span>
          </button>
        ))}
      </div>

      <ul role="tabpanel" className="mt-4 grid gap-3 sm:grid-cols-2">
        {current.items.map((d) => {
          const start = formatDate(d.date)
          const end = formatDate(d.returnDate)
          const full = d.status === 'FULL'
          const selected = picked === d.date
          const child = priceText(d.priceChild, d.priceChildNote)
          const infant = priceText(d.priceInfant, d.priceInfantNote)
          return (
            <li key={d.date}>
              <button
                type="button"
                disabled={full}
                onClick={() => pick(d)}
                aria-pressed={selected}
                className={cn(
                  'flex w-full gap-4 rounded-2xl bg-white p-4 text-left ring-1 transition-all',
                  full ? 'cursor-not-allowed opacity-60 ring-mv-border-soft' : 'ring-mv-border-soft hover:-translate-y-0.5 hover:shadow-md hover:ring-mv-journey-blue',
                  selected && 'ring-2 ring-mv-journey-blue shadow-md',
                )}
              >
                <span className="flex w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-mv-ice-blue py-2 text-mv-royal">
                  <span className="text-[11px] font-semibold uppercase">{start.weekday}</span>
                  <span className="font-display text-2xl leading-none font-extrabold">{start.dm.slice(0, 2)}</span>
                  <span className="text-[10px] font-medium">tháng {Number(d.date.slice(5, 7))}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                    <CalendarDays className="size-3.5" /> {start.dmy} <ArrowRight className="size-3" /> {end.dmy}
                  </span>
                  <span className="mt-1 block font-display text-lg font-extrabold text-mv-offer-red tabular-nums">
                    {d.priceAdult ? formatVnd(d.priceAdult) : <span className="text-base text-mv-deep-navy">Liên hệ báo giá</span>}
                  </span>
                  {(child || infant) && (
                    <span className="block text-xs text-foreground/70">
                      {child && <>Trẻ em: {child}</>}
                      {child && infant && ' · '}
                      {infant && <>Em bé: {infant}</>}
                    </span>
                  )}
                  {d.singleSupplement && <span className="block text-xs text-foreground/70">Phòng đơn: +{formatVnd(d.singleSupplement)}</span>}
                  <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[11px] font-bold',
                        d.status === 'FULL'
                          ? 'bg-mv-soldout-bg text-mv-soldout-text'
                          : d.status === 'LIMITED'
                            ? 'bg-mv-limited-bg text-mv-limited-text'
                            : 'bg-emerald-50 text-emerald-700',
                      )}
                    >
                      {DEPARTURE_STATUS_LABELS[d.status]}
                      {d.seatsAvailable !== undefined && d.status !== 'FULL' ? ` · còn ${d.seatsAvailable} chỗ` : ''}
                    </span>
                    {d.note && <span className="text-[11px] font-semibold text-mv-gold-deep">{d.note}</span>}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      {picked && (
        <>
          <a
            href="#bao-gia"
            className="mt-4 flex items-center justify-center gap-2 rounded-2xl bg-mv-offer-red px-5 py-3 font-semibold text-white shadow-md hover:opacity-95"
          >
            {dateButtonText(quote, pickedPriced, formatDate(picked).dmy)} <ArrowRight className="size-4 shrink-0" />
          </a>
          {pickedPriced && <p className="mt-2 text-center text-xs text-foreground/75">{quote.booking.buttonNote}</p>}
        </>
      )}
    </div>
  )
}
