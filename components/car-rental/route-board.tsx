'use client'

import { useMemo, useState } from 'react'
import { ArrowLeftRight, ArrowRight, Car, Clock, SearchX, Users, X } from 'lucide-react'
import type { CarRentalContent } from '@/lib/car-rental/car-rental-content'
import { orientRoute, routeMatches, routePrice } from '@/lib/car-rental/car-rental-utils'
import { useCarTrip } from '@/components/car-rental/car-trip-provider'
import { cn } from '@/lib/utils'

type Board = CarRentalContent['routeBoard']
type Filter = 'all' | 'ghep' | 'bao'

const PAGE = 12

/**
 * Filterable list of popular routes. Filters are real: mode tabs, from/to
 * boxes shared with the hero search, quick place chips. Each card's button
 * fills the quote form with that route.
 */
export function RouteBoard({
  board,
  labels,
  places,
}: {
  board: Board
  labels: { ghep: string; bao: string }
  places: string[]
}) {
  const { trip, update, pick, searchCount } = useCarTrip()
  const [filter, setFilter] = useState<Filter>('all')
  const [expanded, setExpanded] = useState(false)

  // "Tìm xe" in the hero with Xe ghép / Bao xe narrows the board to that
  // mode. Adjusted during render (React's pattern for "reset on prop change").
  const [seenSearch, setSeenSearch] = useState(searchCount)
  if (seenSearch !== searchCount) {
    setSeenSearch(searchCount)
    if (trip.mode === 'ghep' || trip.mode === 'bao') setFilter(trip.mode)
    setExpanded(false)
  }

  const visible = useMemo(() => board.routes.filter((r) => r.show), [board.routes])
  const results = useMemo(
    () => visible.filter((r) => (filter === 'all' || r.mode === filter) && routeMatches(r, trip.from, trip.to)),
    [visible, filter, trip.from, trip.to],
  )
  const shown = expanded ? results : results.slice(0, PAGE)
  const filtered = filter !== 'all' || trip.from.trim() !== '' || trip.to.trim() !== ''

  const tabs: { id: Filter; label: string }[] = [
    { id: 'all', label: 'Tất cả' },
    { id: 'ghep', label: labels.ghep },
    { id: 'bao', label: labels.bao },
  ]

  return (
    <div>
      {/* Filter bar */}
      <div className="rounded-3xl bg-white p-4 shadow-soft ring-1 ring-mv-border-soft sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
          <div role="tablist" aria-label="Lọc theo hình thức" className="inline-flex shrink-0 gap-1 rounded-full bg-mv-ice-blue p-1">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={filter === t.id}
                onClick={() => {
                  setFilter(t.id)
                  setExpanded(false)
                }}
                className={cn(
                  'rounded-full px-4 py-2 text-sm font-bold transition-colors',
                  filter === t.id ? 'bg-mv-deep-navy text-white shadow' : 'text-mv-slate hover:text-mv-deep-navy',
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="grid flex-1 gap-3 sm:grid-cols-[1fr_auto_1fr]">
            <label className="block">
              <span className="sr-only">Điểm đi</span>
              <input
                list="car-places"
                value={trip.from}
                onChange={(e) => update({ from: e.target.value })}
                placeholder="Điểm đi"
                className="h-11 w-full rounded-xl border border-mv-border-soft px-4 text-sm text-mv-deep-navy focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-300/50"
              />
            </label>
            <button
              type="button"
              onClick={() => update({ from: trip.to, to: trip.from })}
              aria-label="Đổi chiều"
              className="mx-auto grid size-11 place-items-center rounded-xl bg-mv-ice-blue text-mv-deep-navy hover:bg-amber-100"
            >
              <ArrowLeftRight className="size-4" />
            </button>
            <label className="block">
              <span className="sr-only">Điểm đến</span>
              <input
                list="car-places"
                value={trip.to}
                onChange={(e) => update({ to: e.target.value })}
                placeholder="Điểm đến"
                className="h-11 w-full rounded-xl border border-mv-border-soft px-4 text-sm text-mv-deep-navy focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-300/50"
              />
            </label>
          </div>
          {filtered && (
            <button
              type="button"
              onClick={() => {
                setFilter('all')
                update({ from: '', to: '' })
              }}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-mv-slate hover:text-mv-deep-navy"
            >
              <X className="size-4" />
              Xoá lọc
            </button>
          )}
        </div>
        {places.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-[0.12em] text-mv-slate">Điểm đi nhanh:</span>
            {places.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => update({ from: p, to: '' })}
                className={cn(
                  'rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition-colors',
                  trip.from === p && !trip.to
                    ? 'bg-amber-400 text-mv-deep-navy ring-amber-400'
                    : 'bg-white text-mv-deep-navy ring-mv-border-soft hover:ring-amber-400',
                )}
              >
                {p}
              </button>
            ))}
          </div>
        )}
      </div>

      <p className="mt-5 text-sm text-mv-slate" aria-live="polite">
        {results.length > 0 ? (
          <>
            <b className="text-mv-deep-navy">{results.length}</b> tuyến phù hợp
            {(trip.from || trip.to) && (
              <>
                {' '}cho <b className="text-mv-deep-navy">{[trip.from, trip.to].filter(Boolean).join(' → ')}</b>
              </>
            )}
          </>
        ) : null}
      </p>

      {results.length === 0 ? (
        <div className="mt-4 flex flex-col items-center gap-4 rounded-3xl border-2 border-dashed border-amber-300 bg-amber-50/60 px-6 py-10 text-center">
          <SearchX className="size-9 text-amber-600" />
          <p className="max-w-lg text-pretty text-mv-deep-navy">
            Chưa có tuyến dựng sẵn cho hành trình này. Gửi yêu cầu, chuyên viên Minh Việt sẽ tìm xe và báo giá riêng cho bạn.
          </p>
          <button
            type="button"
            onClick={() => pick({ mode: filter === 'ghep' ? 'ghep' : 'bao', picked: '' })}
            className="inline-flex items-center gap-2 rounded-full bg-mv-deep-navy px-6 py-3 text-sm font-bold text-white hover:bg-mv-royal-deep"
          >
            Nhận báo giá tuyến này
            <ArrowRight className="size-4" />
          </button>
        </div>
      ) : (
        <ul className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((r) => {
            const price = routePrice(r)
            const label = r.mode === 'ghep' ? labels.ghep : labels.bao
            const arrow = r.bothWays ? '⇄' : '→'
            return (
              <li
                key={r.id}
                className="group relative flex flex-col overflow-hidden rounded-3xl bg-white shadow-soft ring-1 ring-mv-border-soft transition-all hover:-translate-y-0.5 hover:shadow-soft-lg hover:ring-amber-300"
              >
                <div className="flex items-center justify-between gap-2 px-5 pt-4">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider',
                      r.mode === 'ghep' ? 'bg-sky-100 text-sky-800' : 'bg-amber-100 text-amber-900',
                    )}
                  >
                    {r.mode === 'ghep' ? <Users className="size-3.5" /> : <Car className="size-3.5" />}
                    {label}
                  </span>
                  {r.vehicles && <span className="text-xs font-semibold text-mv-slate">{r.vehicles}</span>}
                </div>
                {/* Route line */}
                <div className="px-5 pt-4">
                  <p className="flex items-center gap-2 font-display text-lg font-extrabold leading-snug text-mv-deep-navy">
                    <span className="size-2.5 shrink-0 rounded-full bg-amber-400 ring-4 ring-amber-100" />
                    {r.from}
                  </p>
                  <div className="ml-[4px] flex h-6 items-center border-l-2 border-dashed border-amber-400 pl-4 text-xs font-bold text-amber-600">
                    <span aria-label={r.bothWays ? 'hai chiều' : 'một chiều'}>{r.bothWays ? '⇅ hai chiều' : '↓ một chiều'}</span>
                  </div>
                  <p className="flex items-center gap-2 font-display text-lg font-extrabold leading-snug text-mv-deep-navy">
                    <span className="size-2.5 shrink-0 rounded-full bg-mv-journey-blue ring-4 ring-sky-100" />
                    {r.to}
                  </p>
                </div>
                <div className="mx-5 mt-4 rounded-2xl bg-gradient-to-r from-amber-50 to-orange-50 px-4 py-3 ring-1 ring-amber-100">
                  {price ? (
                    <>
                      <p className="flex flex-wrap items-baseline gap-x-2">
                        <span className="whitespace-nowrap font-display text-xl font-extrabold text-orange-600">{price.main}</span>
                        <span className="text-xs font-semibold text-mv-slate">{r.mode === 'ghep' ? 'mỗi ghế' : 'mỗi xe, mỗi chuyến'}</span>
                      </p>
                      {price.twoSeats && (
                        <p className="mt-1 text-xs text-mv-slate">
                          Đặt 2 ghế: <b className="whitespace-nowrap text-sm text-mv-deep-navy">{price.twoSeats}</b>
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="font-display text-base font-extrabold text-mv-deep-navy">{board.noPriceLabel}</p>
                  )}
                </div>
                {(r.schedule || r.note) && (
                  <div className="mt-3 space-y-1 px-5 text-xs text-mv-slate">
                    {r.schedule && (
                      <p className="flex items-center gap-1.5">
                        <Clock className="size-3.5" />
                        {r.schedule}
                      </p>
                    )}
                    {r.note && <p>{r.note}</p>}
                  </div>
                )}
                <div className="mt-auto flex items-center justify-between gap-3 px-5 pb-4 pt-4">
                  <p className="text-[11px] leading-snug text-mv-slate">{price ? board.priceNote : 'Xác nhận giá và chỗ với chuyên viên'}</p>
                  <button
                    type="button"
                    onClick={() => {
                      const way = orientRoute(r, trip.from, trip.to)
                      pick({
                        mode: r.mode,
                        from: way.from,
                        to: way.to,
                        picked: `${label} ${way.from} ${arrow} ${way.to}${price ? ` (${price.main}${r.mode === 'ghep' ? '/ghế' : '/xe'})` : ''}`,
                      })
                    }}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-mv-deep-navy px-4 py-2 text-xs font-bold text-white transition-colors group-hover:bg-gradient-to-r group-hover:from-amber-400 group-hover:to-orange-500 group-hover:text-mv-deep-navy"
                  >
                    Đặt tuyến này
                    <ArrowRight className="size-3.5" />
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {results.length > PAGE && (
        <div className="mt-6 text-center">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="rounded-full bg-white px-6 py-3 text-sm font-bold text-mv-deep-navy shadow-soft ring-1 ring-mv-border-soft hover:ring-amber-400"
          >
            {expanded ? 'Thu gọn' : `Xem tất cả ${results.length} tuyến`}
          </button>
        </div>
      )}
    </div>
  )
}
