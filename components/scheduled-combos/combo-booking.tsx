'use client'

import { useMemo, useState } from 'react'
import { adultBand, dayLabel, estimate, monthGrid, nightsOf, priceFrom, thousands, vnd } from '@/lib/scheduled-combos/derive'
import type { AgeBand, Availability, ComboDeparture, PriceClass } from '@/lib/scheduled-combos/schema'
import type { ScheduledComboContent } from '@/lib/scheduled-combos/cms-content'

/** Fired when the visitor presses "Gửi yêu cầu giữ chỗ"; the form below listens. */
export const COMBO_PICKED_EVENT = 'scheduled-combo:picked'
export type ComboPickedDetail = { summary: string }

export type PublicDeparture = Omit<ComboDeparture, 'seats' | 'isOpen'>
const BADGE: Record<Availability, string> = {
  OPEN: 'bg-[#e3f5ea] text-[#0b5c34]',
  LIMITED: 'bg-mv-limited-bg text-mv-limited-text',
  FULL: 'bg-mv-soldout-bg text-mv-soldout-text',
  ASK: 'bg-mv-mist-blue text-mv-royal-deep',
}
const CARD = 'rounded-3xl border border-mv-border-soft bg-white p-5 sm:p-6'
const WEEK = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
/** The flight a visitor most likely wants on that day: cheapest one with seats, else the first. */
function cheapestOn(all: PublicDeparture[], iso: string | undefined, cls: string, band: string): PublicDeparture | undefined {
  const day = all.filter((d) => d.departureDate === iso)
  const priced = day.filter((d) => d.availability !== 'FULL' && d.prices[cls]?.[band] !== undefined)
  return priced.sort((a, b) => a.prices[cls][band] - b.prices[cls][band])[0] ?? day.find((d) => d.availability !== 'FULL') ?? day[0]
}
/** Shown below the priced ages. Never an amount: the total says it is not included yet. */
const INFANT = '_infant'

export function ComboBooking({
  departures,
  priceClasses,
  ageBands,
  cutoffDays,
  text,
  availability,
  askPrice,
  zaloHref,
  seatsChecked,
  hasFlight,
  children,
}: {
  departures: PublicDeparture[]
  priceClasses: Pick<PriceClass, 'key' | 'label' | 'detail'>[]
  ageBands: AgeBand[]
  cutoffDays: number
  text: ScheduledComboContent['detail']
  availability: ScheduledComboContent['availability']
  askPrice: string
  zaloHref: string
  /** "22:30, 22/12", or empty when unknown. */
  seatsChecked: string
  hasFlight: boolean
  /** Includes, excludes, conditions: under the calendar on a computer, after the booking box on a phone. */
  children: React.ReactNode
}) {
  const adult = adultBand(ageBands)?.key ?? ''
  const months = useMemo(() => [...new Set(departures.map((d) => d.departureDate.slice(0, 7)))], [departures])
  const firstPriced = departures.find((d) => d.availability !== 'FULL' && priceFrom(d.prices, adult) !== undefined) ?? departures[0]
  const firstClass = priceClasses.find((c) => firstPriced?.prices[c.key]?.[adult] !== undefined)?.key ?? priceClasses[0].key
  const [cls, setCls] = useState(firstClass)
  const first = cheapestOn(departures, firstPriced?.departureDate, firstClass, adult) ?? firstPriced
  const [month, setMonth] = useState(first?.departureDate.slice(0, 7) ?? '')
  const [pickedId, setPickedId] = useState<string | undefined>(first?.id)
  const [party, setParty] = useState<Record<string, number>>({ [adult]: 1 })

  const lowest = Math.min(...ageBands.map((b) => b.minAge))
  const bands: AgeBand[] = lowest > 0 ? [...ageBands, { key: INFANT, label: text.infant.replace('{tuoi}', String(lowest)), minAge: 0, maxAge: lowest - 1 }] : ageBands
  const byDay = useMemo(() => {
    const days = new Map<string, PublicDeparture[]>()
    for (const d of departures) days.set(d.departureDate, [...(days.get(d.departureDate) ?? []), d])
    return days
  }, [departures])
  const picked = departures.find((d) => d.id === pickedId)
  const sameDay = (picked && byDay.get(picked.departureDate)) ?? []
  const prices = picked?.prices[cls]
  const { total, missing } = estimate(prices, party, bands)
  const priced = prices?.[adult] !== undefined
  const guests = Object.values(party).reduce((a, b) => a + b, 0)

  const cheapest = (list: PublicDeparture[]) => {
    const amounts = list.filter((d) => d.availability !== 'FULL').flatMap((d) => d.prices[cls]?.[adult] ?? [])
    return amounts.length ? Math.min(...amounts) : undefined
  }
  const pickDay = (iso: string) => setPickedId(cheapestOn(departures, iso, cls, adult)?.id)
  const pickMonth = (m: string) => {
    setMonth(m)
    const day = departures.find((d) => d.departureDate.startsWith(m) && d.availability !== 'FULL') ?? departures.find((d) => d.departureDate.startsWith(m))
    if (day) pickDay(day.departureDate)
  }
  const step = (band: string, by: number) => setParty((p) => ({ ...p, [band]: Math.max(band === adult ? 1 : 0, Math.min(50, (p[band] ?? 0) + by)) }))
  const leg = (iso: string, code: string, time?: string) => [dayLabel(iso), time && `bay ${time}`, code && `chuyến ${code}`].filter(Boolean).join(', ')

  const notes = [
    !priced && text.noPriceNote,
    priced && missing.length > 0 && `${text.missing} ${missing.join(', ')}.`,
    priced && guests === 1 && text.soloNote,
    priced && !missing.length && text.included,
  ].filter(Boolean)
  const totalText = priced ? vnd(total) : askPrice

  const request = () => {
    if (!picked) return
    const summary = [
      `Đi ${leg(picked.departureDate, picked.outboundCode, picked.outboundTime)}`,
      `Về ${leg(picked.returnDate, picked.returnCode, picked.returnTime)}`,
      priceClasses.find((c) => c.key === cls)?.label,
      bands.filter((b) => party[b.key]).map((b) => `${party[b.key]} ${b.label}`).join(', '),
      `${text.totalLabel}: ${totalText}${missing.length && priced ? ` (chưa gồm ${missing.join(', ')})` : ''}`,
    ]
      .filter(Boolean)
      .join(' | ')
    window.dispatchEvent(new CustomEvent<ComboPickedDetail>(COMBO_PICKED_EVENT, { detail: { summary } }))
    document.getElementById('bao-gia')?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="flex min-w-0 flex-col gap-6">
        {departures.length === 0 ? (
          <p className={`${CARD} text-mv-slate`}>{text.noDates}</p>
        ) : (
          <>
            {priceClasses.length > 1 && (
              <section className={CARD}>
                <h2 className="mb-4 font-display text-[22px] font-bold text-mv-deep-navy">{text.classTitle}</h2>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {priceClasses.map((c) => (
                    <button key={c.key} type="button" aria-pressed={cls === c.key} onClick={() => setCls(c.key)} className={`flex flex-col gap-1.5 rounded-2xl border-2 p-4 text-left ${cls === c.key ? 'border-mv-journey-blue bg-mv-mist-blue' : 'border-mv-border-soft bg-white hover:border-[#c5d9ec]'}`}>
                      <strong className="text-mv-deep-navy">{c.label}</strong>
                      {c.detail && <span className="text-sm leading-snug text-mv-slate">{c.detail}</span>}
                    </button>
                  ))}
                </div>
              </section>
            )}
            <section className={CARD}>
              <h2 className="font-display text-[22px] font-bold text-mv-deep-navy">{text.dateTitle}</h2>
              <div role="group" aria-label={text.dateTitle} className="my-4 flex flex-wrap gap-2">
                {months.map((m) => (
                  <button key={m} type="button" aria-pressed={m === month} onClick={() => pickMonth(m)} className={`rounded-xl border border-[#c5d9ec] px-4 py-2.5 text-sm font-semibold ${m === month ? 'bg-mv-royal text-white' : 'bg-white text-mv-deep-navy'}`}>
                    Tháng {Number(m.slice(5))}/{m.slice(0, 4)}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
                {WEEK.map((w) => <div key={w} className="py-1 text-center text-[13px] font-semibold text-mv-slate">{w}</div>)}
                {month && monthGrid(month).map((iso, i) => {
                  if (!iso) return <div key={`x${i}`} />
                  const list = byDay.get(iso)
                  const day = Number(iso.slice(8))
                  if (!list) return <div key={iso} className="flex min-h-16 flex-col items-center justify-center rounded-xl bg-[#f5f7fa] text-[#66758a] sm:min-h-[74px]"><span className="text-[17px]">{day}</span></div>
                  const on = picked?.departureDate === iso
                  const full = list.every((d) => d.availability === 'FULL')
                  const price = cheapest(list)
                  const note = full ? availability.FULL : price === undefined ? text.askShort : thousands(price)
                  return (
                    <button key={iso} type="button" aria-pressed={on} aria-label={`${dayLabel(iso)}, ${full || price === undefined ? note : vnd(price)}`} onClick={() => pickDay(iso)} className={`flex min-h-16 flex-col items-center justify-center gap-0.5 rounded-xl border-2 px-0.5 sm:min-h-[74px] ${on ? 'border-mv-journey-blue bg-mv-mist-blue' : 'border-mv-border-soft bg-white hover:border-mv-sky-cyan'}`}>
                      <strong className="text-[17px] text-mv-deep-navy">{day}</strong>
                      <span className={`text-center text-[11px] font-semibold leading-tight sm:text-[13px] ${!full && price !== undefined ? 'text-[#c0261a]' : 'text-mv-slate'}`}>{note}</span>
                    </button>
                  )
                })}
              </div>
              <p className="mt-4 text-sm leading-normal text-mv-slate">{cutoffDays > 0 && <strong className="text-mv-deep-navy">{text.cutoffNote.replace('{ngay}', String(cutoffDays))} </strong>}{text.calendarNote}</p>

              {hasFlight && sameDay.length > 1 && (
                <>
                  <h3 className="mb-3 mt-6 font-display text-lg font-bold text-mv-deep-navy">{text.flightTitle}, {dayLabel(picked!.departureDate)}</h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {sameDay.map((d) => {
                      const amount = d.prices[cls]?.[adult]
                      return (
                        <button key={d.id} type="button" aria-pressed={d.id === pickedId} onClick={() => setPickedId(d.id)} className={`flex justify-between gap-3 rounded-2xl border-2 p-3.5 text-left ${d.id === pickedId ? 'border-mv-journey-blue bg-mv-mist-blue' : 'border-mv-border-soft bg-white'}`}>
                          <span className="flex flex-col gap-1 text-sm text-mv-deep-navy">
                            <span><strong>{text.outbound} {d.outboundTime}</strong> {d.outboundCode}</span>
                            <span>{d.returnTime || d.returnCode ? <><strong>{text.inbound} {d.returnTime}</strong> {d.returnCode}</> : text.returnUnknown}</span>
                            <span className="text-mv-slate">{text.inbound} {dayLabel(d.returnDate)}</span>
                          </span>
                          <span className="flex flex-col items-end gap-1.5">
                            <strong className="text-[17px] text-[#c0261a]">{amount === undefined ? askPrice : vnd(amount)}</strong>
                            <span className={`rounded-full px-2.5 py-1 text-right text-xs font-semibold ${BADGE[d.availability]}`}>{availability[d.availability]}</span>
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </>
              )}
            </section>
          </>
        )}
      </div>

      {picked && (
        <aside aria-live="polite" className="flex flex-col gap-4 rounded-3xl border border-[#c5d9ec] bg-white p-5 sm:p-6 lg:sticky lg:top-28 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-[22px] font-bold text-mv-deep-navy">{dayLabel(picked.departureDate)}</h2>
            <span className={`rounded-full px-3 py-1.5 text-[13px] font-bold ${BADGE[picked.availability]}`}>{availability[picked.availability]}</span>
            {seatsChecked && <p className="w-full text-[13px] text-mv-slate">{text.seatsChecked.replace('{luc}', seatsChecked)}</p>}
          </div>
          <div className="rounded-2xl bg-mv-ice-blue px-4 py-3.5 text-[15px] leading-relaxed text-mv-deep-navy">
            <p><strong>{text.outbound}</strong> {leg(picked.departureDate, picked.outboundCode, picked.outboundTime)}</p>
            <p><strong>{text.inbound}</strong> {leg(picked.returnDate, picked.returnCode, picked.returnTime)}</p>
            {hasFlight && !picked.returnCode && !picked.returnTime && <p className="text-mv-slate">{text.returnUnknown}</p>}
            <p className="text-mv-slate">{nightsOf(picked) + 1} ngày {nightsOf(picked)} đêm</p>
          </div>
          {bands.map((b) => (
            <div key={b.key} className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[15px] font-semibold text-mv-deep-navy">{b.label}</p>
                <p className="text-sm text-mv-slate">{prices?.[b.key] !== undefined ? vnd(prices[b.key]) : b.key === INFANT && hasFlight ? text.infantPrice : askPrice}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button type="button" aria-label={`Bớt ${b.label}`} onClick={() => step(b.key, -1)} className="size-11 rounded-xl border border-[#c5d9ec] text-xl text-mv-deep-navy">−</button>
                <strong className="w-6 text-center text-mv-deep-navy">{party[b.key] ?? 0}</strong>
                <button type="button" aria-label={`Thêm ${b.label}`} onClick={() => step(b.key, 1)} className="size-11 rounded-xl border border-[#c5d9ec] text-xl text-mv-deep-navy">+</button>
              </div>
            </div>
          ))}
          <div className="border-t border-mv-border-soft pt-3.5">
            <p className="text-sm text-mv-slate">{text.totalLabel} {text.totalFor.replace('{so}', String(guests))}</p>
            <p className="font-display text-[32px] font-extrabold leading-tight text-mv-offer-red">{totalText}</p>
            <p className="mt-1 text-sm leading-normal text-mv-slate">{notes.join(' ')}</p>
          </div>
          <button type="button" onClick={request} className="rounded-2xl bg-mv-ticket-orange p-4 font-bold text-white hover:bg-[#d4570a]">{text.submit}</button>
          <a href={zaloHref} target="_blank" rel="noopener noreferrer" className="rounded-2xl border border-[#c5d9ec] p-3.5 text-center font-semibold text-mv-royal">{text.zalo}</a>
          <p className="text-[13px] leading-normal text-mv-slate">{text.confirmNote}</p>
        </aside>
      )}
      <div className="min-w-0 lg:col-start-1 lg:row-start-2">{children}</div>
    </div>
  )
}
