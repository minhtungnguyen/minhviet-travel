'use client'

import { nameWithCode } from '@/lib/group-tours/tour-code'
import Link from 'next/link'
import { useEffect, useRef } from 'react'
import { BadgeCheck, ChevronDown, MessageCircleQuestion } from 'lucide-react'
import { SafeImage as Image } from '@/components/showroom/safe-image'
import { trackEvent } from '@/lib/analytics/events'
import { formatVnd } from '@/lib/group-tours/derive'
import type { BadgeKind, Comparison, CompareColumn } from '@/lib/group-tours/compare'
import { COMPARE_ADVICE_EVENT, type CompareAdviceDetail } from '@/components/group-tours/group-tour-quote-tabs'
import { cn } from '@/lib/utils'

const BADGE_STYLE: Record<BadgeKind, string> = {
  recommended: 'bg-mv-gold text-mv-deep-navy',
  cheapest: 'bg-mv-offer-red text-white',
  most_sights: 'bg-mv-journey-blue text-white',
  best_hotel: 'bg-mv-deep-navy text-white',
  no_shop: 'bg-emerald-600 text-white',
}

const slugOf = (c: CompareColumn) => c.href.split('/').filter(Boolean).pop() ?? c.id

function Badges({ column }: { column: CompareColumn }) {
  if (!column.badges.length) return null
  return (
    <ul className="mt-2 space-y-1.5">
      {column.badges.map((b) => (
        <li key={b.kind}>
          <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold', BADGE_STYLE[b.kind])}>
            {b.kind === 'recommended' && <BadgeCheck className="size-3.5" />}
            {b.label}
          </span>
          <span className="mt-0.5 block text-xs leading-snug text-foreground/70">{b.reason}</span>
        </li>
      ))}
    </ul>
  )
}

function Head({ column, current }: { column: CompareColumn; current: boolean }) {
  return (
    <div>
      {column.image && (
        <div className="relative mb-3 aspect-[16/10] overflow-hidden rounded-2xl bg-mv-ice-blue">
          <Image src={column.image.src} alt={column.image.alt} fill sizes="(max-width: 768px) 80vw, 260px" className="object-cover" />
        </div>
      )}
      {current ? (
        <span className="mb-1 inline-block rounded-full bg-mv-ice-blue px-2 py-0.5 text-[11px] font-bold text-mv-royal">Tour bạn đang xem</span>
      ) : null}
      <Link href={column.href} className="block font-display text-base leading-snug font-bold text-mv-deep-navy hover:text-mv-journey-blue">
        {column.name}
      </Link>
      {column.code && <p className="mt-0.5 text-xs font-semibold break-all text-muted-foreground">Mã tour: {column.code}</p>}
      <div className="mt-1 font-display text-lg font-extrabold text-mv-offer-red tabular-nums">
        {column.priceFrom ? `Từ ${formatVnd(column.priceFrom)}` : <span className="text-sm text-mv-deep-navy">Liên hệ báo giá</span>}
      </div>
      <Badges column={column} />
    </div>
  )
}

function CellLines({ lines, empty, note }: { lines: string[]; empty: boolean; note?: string }) {
  return (
    <div>
      <ul className={cn('space-y-0.5 text-sm leading-snug', empty ? 'text-muted-foreground italic' : 'text-foreground/85')}>
        {lines.map((l, i) => (
          <li key={i} className={i === 0 && !empty ? 'font-semibold text-mv-deep-navy' : undefined}>
            {l}
          </li>
        ))}
      </ul>
      {note && <p className="mt-1.5 rounded-lg bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-900">{note}</p>}
    </div>
  )
}

/**
 * The side-by-side table of 2–4 tours of one route (bước D1). Desktop: a
 * table, the columns are the tours. Phone: one card per tour, swiped
 * sideways. Rows every tour shares fold into "Giống nhau".
 */
export function TourCompareTable({
  comparison,
  currentId,
  place,
  showAdvice = true,
}: {
  comparison: Comparison
  currentId?: string
  place: 'tour_page' | 'compare_page'
  showAdvice?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const { columns, rows, same } = comparison
  const ids = columns.map(slugOf).join(',')

  useEffect(() => {
    if (place === 'compare_page') trackEvent('compare_tours', { compare_action: 'open_page', item_count: columns.length, item_id: ids, content_type: place })
  }, [columns.length, ids, place])

  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        trackEvent('compare_tours', { compare_action: 'view_table', item_count: columns.length, item_id: ids, content_type: place })
        io.disconnect()
      }
    })
    io.observe(el)
    return () => io.disconnect()
  }, [columns.length, ids, place])

  const askAdvice = () => {
    const detail: CompareAdviceDetail = { tours: columns.map((c) => nameWithCode(c.name, c.code)) }
    window.dispatchEvent(new CustomEvent(COMPARE_ADVICE_EVENT, { detail }))
    trackEvent('compare_tours', { compare_action: 'ask_advice', item_count: columns.length, item_id: ids, content_type: place })
    document.getElementById('bao-gia')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const gridCols = { gridTemplateColumns: `150px repeat(${columns.length}, minmax(0, 1fr))` }

  return (
    <div ref={ref}>
      {/* Desktop / tablet: real table */}
      <div className="hidden overflow-hidden rounded-3xl bg-white ring-1 ring-black/5 md:block">
        <div className="grid gap-4 border-b border-mv-border-soft p-5" style={gridCols}>
          <div className="self-end text-xs font-bold text-muted-foreground uppercase">Tiêu chí</div>
          {columns.map((c) => (
            <Head key={c.id} column={c} current={c.id === currentId} />
          ))}
        </div>
        {rows.map((r, ri) => (
          <div key={r.key} className={cn('grid gap-4 px-5 py-3.5', ri % 2 ? 'bg-mv-cream/40' : 'bg-white')} style={gridCols}>
            <div className="text-sm font-bold text-mv-deep-navy">{r.label}</div>
            {r.cells.map((cell, i) => (
              <CellLines key={i} {...cell} />
            ))}
          </div>
        ))}
      </div>

      {/* Phone: one card per tour, swipe sideways */}
      <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 md:hidden">
        {columns.map((c, ci) => (
          <article key={c.id} className="w-[82%] shrink-0 snap-start rounded-3xl bg-white p-4 ring-1 ring-black/5">
            <Head column={c} current={c.id === currentId} />
            <dl className="mt-3 divide-y divide-mv-border-soft">
              {rows.map((r) => (
                <div key={r.key} className="py-2.5">
                  <dt className="mb-1 text-xs font-bold text-muted-foreground uppercase">{r.label}</dt>
                  <dd>
                    <CellLines {...r.cells[ci]} />
                  </dd>
                </div>
              ))}
            </dl>
          </article>
        ))}
      </div>
      <p className="mt-1 text-xs text-muted-foreground md:hidden">Vuốt ngang để xem tour tiếp theo.</p>
      {same.length > 0 && (
        <details className="group mt-3 rounded-2xl bg-white ring-1 ring-black/5">
          <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-3 text-sm font-semibold text-mv-journey-blue">
            <ChevronDown className="size-4 shrink-0 transition-transform group-open:rotate-180" />
            Giống nhau ở {same.length} tiêu chí: {same.map((r) => r.label.toLowerCase()).join(', ')}
          </summary>
          {same.map((r) => (
            <div key={r.key} className="grid gap-1 px-5 py-3 md:grid-cols-[150px_minmax(0,1fr)] md:gap-4">
              <div className="text-sm font-bold text-mv-deep-navy">{r.label}</div>
              <CellLines {...r.cells[0]} />
            </div>
          ))}
        </details>
      )}

      {showAdvice && (
        <div className="mt-4 flex flex-col gap-3 rounded-2xl bg-mv-ice-blue/60 px-5 py-4 sm:flex-row sm:items-center">
          <p className="min-w-0 flex-1 text-sm text-mv-deep-navy">Chưa biết chọn tour nào? Gửi nhu cầu, Minh Việt tư vấn tour hợp với bạn nhất.</p>
          <button
            type="button"
            onClick={askAdvice}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-mv-journey-blue px-5 py-2.5 text-sm font-semibold text-white hover:bg-mv-royal"
          >
            <MessageCircleQuestion className="size-4" /> Tư vấn cho tôi chọn
          </button>
        </div>
      )}
    </div>
  )
}
