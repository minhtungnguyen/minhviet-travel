'use client'

import { ArrowLeftRight, CalendarDays, Car, Clock, Luggage, MapPin, Search, Send, Users } from 'lucide-react'
import type { CarMode } from '@/lib/car-rental/car-rental-content'
import { QUOTE_ANCHOR, scrollToAnchor, useCarTrip } from '@/components/car-rental/car-trip-provider'
import { cn } from '@/lib/utils'

export type ModeTab = { mode: CarMode; title: string }

const FIELD =
  'h-11 w-full min-w-0 rounded-xl border border-mv-border-soft bg-white pl-9 pr-2 text-sm text-mv-deep-navy placeholder:text-mv-slate/70 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-300/50'

function Labeled({ label, icon: Icon, children, className }: { label: string; icon: typeof MapPin; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn('block', className)}>
      <span className="mb-1 block text-[11px] font-bold uppercase tracking-[0.12em] text-mv-slate">{label}</span>
      <span className="relative block">
        <Icon aria-hidden className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-amber-600" />
        {children}
      </span>
    </label>
  )
}

/**
 * The hero "Tìm xe" box. "Tìm xe" filters the routes below and scrolls to
 * them (or to the airport / self-drive block); "Nhận báo giá" jumps to the
 * form with the same trip filled in. Nothing is booked here.
 */
export function CarHeroSearch({
  title,
  searchButton,
  quoteButton,
  note,
  modes,
  places,
  vehicles,
}: {
  title: string
  searchButton: string
  quoteButton: string
  note: string
  modes: ModeTab[]
  places: string[]
  vehicles: string[]
}) {
  const { trip, update, search } = useCarTrip()
  const selfDrive = trip.mode === 'tu-lai'

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        search({ picked: '' })
      }}
      className="relative rounded-3xl bg-white/95 p-5 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.6)] ring-1 ring-white/40 backdrop-blur sm:p-6"
      aria-label={title}
    >
      <p className="font-display text-lg font-extrabold text-mv-deep-navy">{title}</p>

      <div role="radiogroup" aria-label="Hình thức" className="mt-3 grid grid-cols-2 gap-1.5 rounded-2xl bg-mv-ice-blue p-1.5 sm:grid-cols-4">
        {modes.map((m) => {
          const active = trip.mode === m.mode
          return (
            <button
              key={m.mode}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => update({ mode: m.mode })}
              className={cn(
                'rounded-xl px-2 py-2 text-xs font-bold transition-all sm:text-[13px]',
                active
                  ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-mv-deep-navy shadow-md'
                  : 'text-mv-slate hover:bg-white hover:text-mv-deep-navy',
              )}
            >
              {m.title}
            </button>
          )
        })}
      </div>

      <datalist id="car-places">
        {places.map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>

      <div className="mt-4 grid grid-cols-2 gap-3">
        {selfDrive ? (
          <Labeled label="Nơi nhận xe" icon={MapPin} className="col-span-2">
            <input className={FIELD} value={trip.from} onChange={(e) => update({ from: e.target.value })} placeholder="Quận, phường tại Hải Phòng" />
          </Labeled>
        ) : (
          <div className="relative col-span-2 grid gap-3 sm:grid-cols-2">
            <Labeled label="Điểm đón" icon={MapPin}>
              <input
                className={FIELD}
                list="car-places"
                value={trip.from}
                onChange={(e) => update({ from: e.target.value })}
                placeholder="VD: Hà Nội"
                autoComplete="off"
              />
            </Labeled>
            <Labeled label="Điểm đến" icon={MapPin}>
              <input
                className={FIELD}
                list="car-places"
                value={trip.to}
                onChange={(e) => update({ to: e.target.value })}
                placeholder="VD: Hải Phòng"
                autoComplete="off"
              />
            </Labeled>
            <button
              type="button"
              onClick={() => update({ from: trip.to, to: trip.from })}
              aria-label="Đổi chiều điểm đón và điểm đến"
              className="absolute left-1/2 top-[30px] hidden size-8 -translate-x-1/2 place-items-center rounded-full bg-mv-deep-navy text-amber-300 shadow-md ring-2 ring-white transition-transform hover:rotate-180 sm:grid"
            >
              <ArrowLeftRight className="size-4" />
            </button>
          </div>
        )}
        <Labeled label={selfDrive ? 'Ngày nhận xe' : 'Ngày đi'} icon={CalendarDays}>
          <input type="date" className={FIELD} value={trip.date} onChange={(e) => update({ date: e.target.value })} />
        </Labeled>
        <Labeled label="Giờ" icon={Clock}>
          <input type="time" className={FIELD} value={trip.time} onChange={(e) => update({ time: e.target.value })} />
        </Labeled>
        {selfDrive ? (
          <Labeled label="Số ngày thuê" icon={CalendarDays} className="col-span-2">
            <input
              type="number"
              min={1}
              inputMode="numeric"
              className={FIELD}
              value={trip.days}
              onChange={(e) => update({ days: e.target.value })}
              placeholder="VD: 3"
            />
          </Labeled>
        ) : (
          <>
            <Labeled label="Số khách" icon={Users}>
              <input
                type="number"
                min={1}
                inputMode="numeric"
                className={FIELD}
                value={trip.passengers}
                onChange={(e) => update({ passengers: e.target.value })}
                placeholder="VD: 4"
              />
            </Labeled>
            <Labeled label="Hành lý" icon={Luggage}>
              <input className={FIELD} value={trip.luggage} onChange={(e) => update({ luggage: e.target.value })} placeholder="VD: 3 vali lớn" />
            </Labeled>
            <Labeled label="Loại xe mong muốn" icon={Car} className="col-span-2">
              <select className={cn(FIELD, 'appearance-none')} value={trip.vehicle} onChange={(e) => update({ vehicle: e.target.value })}>
                <option value="">Chưa rõ, nhờ tư vấn</option>
                {vehicles.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </Labeled>
          </>
        )}
      </div>

      <div className="mt-5 grid gap-2.5 sm:grid-cols-[1.2fr_1fr]">
        <button
          type="submit"
          className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 text-sm font-extrabold text-mv-deep-navy shadow-[0_12px_30px_-12px_rgba(245,158,11,0.9)] transition-transform hover:-translate-y-0.5"
        >
          <Search className="size-4" />
          {searchButton}
        </button>
        <button
          type="button"
          onClick={() => scrollToAnchor(QUOTE_ANCHOR)}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-mv-deep-navy text-sm font-bold text-white transition-colors hover:bg-mv-royal-deep"
        >
          <Send className="size-4" />
          {quoteButton}
        </button>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-mv-slate">{note}</p>
    </form>
  )
}
