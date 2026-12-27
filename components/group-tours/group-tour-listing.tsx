'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { MapPin, Scale, Search, SlidersHorizontal, X } from 'lucide-react'
import { TourCard } from '@/components/group-tours/tour-card'
import { groupTourProductType, productTagKey, type PublicProductTags } from '@/lib/product-tags/product-ref'
import {
  applyFilters,
  buildFilterOptions,
  FILTER_KEYS,
  pickupFromLegacy,
  SORTS,
  type FilterOption,
  type SortId,
  type TourCardModel,
  type TourFilters,
} from '@/lib/group-tours/derive'
import { fillPickupText } from '@/lib/group-tour-pickups/public'
import type { GroupTourPageContent } from '@/lib/group-tours/cms-content'
import { cn } from '@/lib/utils'
import { useTrackSearch } from '@/hooks/use-track-search'
import { MascotArt } from '@/components/mascot/mascot-art'
import { trackEvent } from '@/lib/analytics/events'
import { COMPARE_MAX, COMPARE_MIN, comparePageHref } from '@/lib/group-tours/compare-links'

type FilterKey = Exclude<(typeof FILTER_KEYS)[number], 'q' | 'sort'>

type FilterGroup = { key: FilterKey; label: string; option: keyof ReturnType<typeof buildFilterOptions> }

/** Tours shown at first and added by each "Xem thêm": hundreds of cards at once would slow a phone down. */
const PAGE_SIZE = 30

const OTHER_GROUPS: FilterGroup[] = [
  { key: 'month', label: 'Tháng khởi hành', option: 'months' },
  { key: 'region', label: 'Khu vực', option: 'regions' },
  { key: 'country', label: 'Quốc gia, vùng', option: 'countries' },
  { key: 'price', label: 'Ngân sách', option: 'prices' },
  { key: 'season', label: 'Mùa', option: 'seasons' },
  { key: 'duration', label: 'Số ngày', option: 'durations' },
  { key: 'transport', label: 'Phương tiện', option: 'transports' },
  { key: 'carrier', label: 'Hãng bay, nhà xe', option: 'carriers' },
  { key: 'stars', label: 'Khách sạn', option: 'stars' },
  { key: 'theme', label: 'Chủ đề', option: 'themes' },
]

function readUrl(): TourFilters {
  if (typeof window === 'undefined') return {}
  const params = new URLSearchParams(window.location.search)
  const filters: TourFilters = {}
  for (const key of FILTER_KEYS) {
    const value = params.get(key)
    if (value) (filters as Record<string, string>)[key] = value
  }
  return filters
}

function writeUrl(filters: TourFilters) {
  const params = new URLSearchParams()
  for (const key of FILTER_KEYS) {
    const value = filters[key]
    if (value) params.set(key, value)
  }
  const query = params.toString()
  window.history.replaceState(null, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`)
}

function Chips({
  options,
  value,
  onChange,
}: {
  options: FilterOption[]
  value?: string
  onChange: (value: string | undefined) => void
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const active = value === o.value
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(active ? undefined : o.value)}
            className={cn(
              'rounded-full border px-3 py-1.5 text-sm font-medium transition-colors',
              active
                ? 'border-mv-journey-blue bg-mv-journey-blue text-white shadow-sm'
                : 'border-mv-border-soft bg-white text-mv-deep-navy hover:border-mv-journey-blue hover:text-mv-journey-blue',
            )}
          >
            {o.label} <span className={cn('text-xs', active ? 'text-white/80' : 'text-muted-foreground')}>({o.count})</span>
          </button>
        )
      })}
    </div>
  )
}

/**
 * The searchable, filterable tour list. Filters live in the URL
 * (?month=2027-03&country=Nhật Bản) so a filtered view can be shared or
 * linked from the homepage; options come from the data itself, with counts.
 */
export function GroupTourListing({
  tours,
  searchPlaceholder,
  emptyTitle,
  emptyText,
  tags = {},
  compareText,
  pickupText,
}: {
  tours: TourCardModel[]
  searchPlaceholder: string
  emptyTitle: string
  emptyText: string
  /** Real-data tags by productTagKey (migrations/0070). They never change the order. */
  tags?: PublicProductTags
  compareText: GroupTourPageContent['compare']
  pickupText: GroupTourPageContent['pickup']
}) {
  const GROUPS: FilterGroup[] = [
    { key: 'pickup', label: pickupText.stripTitle, option: 'pickups' },
    { key: 'pickupKind', label: pickupText.kindTitle, option: 'pickupKinds' },
    ...OTHER_GROUPS,
  ]
  const [filters, setFilters] = useState<TourFilters>({})
  const [limit, setLimit] = useState(PAGE_SIZE)
  const [panelOpen, setPanelOpen] = useState(false)
  const [picked, setPicked] = useState<string[]>([])
  const pickedTours = picked.map((id) => tours.find((t) => t.id === id)).filter((t): t is TourCardModel => Boolean(t))
  const togglePick = (tour: TourCardModel) =>
    setPicked((list) => {
      if (list.includes(tour.id)) return list.filter((id) => id !== tour.id)
      if (list.length >= COMPARE_MAX) return list
      trackEvent('compare_tours', { compare_action: 'pick', item_count: list.length + 1, item_id: tour.slug, content_type: 'listing' })
      return [...list, tour.id]
    })

  // The page is static (ISR), so the URL filters are read in the browser after hydration.
  useEffect(() => {
    const sync = () => {
      setFilters(pickupFromLegacy(readUrl(), tours))
      setLimit(PAGE_SIZE)
    }
    const frame = requestAnimationFrame(sync)
    window.addEventListener('popstate', sync)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('popstate', sync)
    }
  }, [tours])

  const update = (patch: Partial<TourFilters>) => {
    setLimit(PAGE_SIZE)
    setFilters((current) => {
      const next = { ...current, ...patch }
      for (const key of Object.keys(next) as (keyof TourFilters)[]) if (!next[key]) delete next[key]
      writeUrl(next)
      return next
    })
  }

  const options = useMemo(() => buildFilterOptions(tours, pickupText), [tours, pickupText])
  const results = useMemo(() => applyFilters(tours, filters), [tours, filters])
  useTrackSearch(filters.q ?? '', 'tour_ghep')
  const active = GROUPS.filter((g) => filters[g.key])
  const visibleGroups = GROUPS.filter((g) => (options[g.option] as FilterOption[]).length > 1 || filters[g.key])

  const pickupArea = filters.pickup ? options.pickups.find((o) => o.value === filters.pickup)?.label : undefined
  const pickupNote = (tour: TourCardModel) =>
    pickupArea && tour.pickupAreas.some((a) => a.slug === filters.pickup && !a.clear) ? fillPickupText(pickupText.cardFilterNote, { area: pickupArea }) : undefined

  // A shared link "?pickup=..." may point at a chip outside the phone screen: bring it into the strip.
  const strip = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const box = strip.current
    const chip = box?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!box || !chip) return
    const left = chip.getBoundingClientRect().left - box.getBoundingClientRect().left
    if (left < 0 || left + chip.offsetWidth > box.clientWidth) box.scrollLeft += left
  }, [filters.pickup])

  const labelOf = (key: FilterKey, value: string) => {
    const group = GROUPS.find((g) => g.key === key)!
    return (options[group.option] as FilterOption[]).find((o) => o.value === value)?.label ?? value
  }

  const filterPanel = (
    <div className="space-y-6">
      {visibleGroups.map((group) => (
        <fieldset key={group.key}>
          <legend className="mb-2.5 text-xs font-bold tracking-wider text-mv-deep-navy uppercase">{group.label}</legend>
          <Chips
            options={options[group.option] as FilterOption[]}
            value={filters[group.key]}
            onChange={(value) => update({ [group.key]: value })}
          />
        </fieldset>
      ))}
    </div>
  )

  return (
    <div>
      {/* Search + sort */}
      <div className="flex flex-col gap-3 rounded-3xl bg-white p-3 shadow-soft ring-1 ring-black/5 sm:flex-row sm:items-center">
        <label className="relative flex-1">
          <span className="sr-only">Tìm tour</span>
          <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={filters.q ?? ''}
            onChange={(e) => update({ q: e.target.value })}
            placeholder={searchPlaceholder}
            className="h-12 w-full rounded-2xl border border-mv-border-soft bg-mv-warm-white pr-4 pl-12 text-base outline-none focus:border-mv-journey-blue focus:ring-2 focus:ring-mv-journey-blue/20"
          />
        </label>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setPanelOpen(true)}
            className="flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl border border-mv-border-soft px-4 font-semibold text-mv-deep-navy lg:hidden"
          >
            <SlidersHorizontal className="size-4" /> Bộ lọc{active.length ? ` (${active.length})` : ''}
          </button>
          <label className="flex-1 sm:flex-none">
            <span className="sr-only">Sắp xếp</span>
            <select
              value={filters.sort ?? 'goi-y'}
              onChange={(e) => update({ sort: e.target.value === 'goi-y' ? undefined : (e.target.value as SortId) })}
              className="h-12 w-full rounded-2xl border border-mv-border-soft bg-white px-4 font-medium text-mv-deep-navy"
            >
              {SORTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Quick month strip: the thing people pick first */}
      {options.months.length > 1 && (
        <div className="mt-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            onClick={() => update({ month: undefined })}
            className={cn(
              'shrink-0 rounded-2xl px-4 py-2.5 text-sm font-bold transition-colors',
              !filters.month ? 'bg-mv-gold text-mv-deep-navy shadow-sm' : 'bg-white text-mv-deep-navy ring-1 ring-mv-border-soft',
            )}
          >
            Mọi tháng
          </button>
          {options.months.map((m) => (
            <button
              key={m.value}
              type="button"
              onClick={() => update({ month: filters.month === m.value ? undefined : m.value })}
              className={cn(
                'shrink-0 rounded-2xl px-4 py-2.5 text-left text-sm font-bold transition-colors',
                filters.month === m.value ? 'bg-mv-gold text-mv-deep-navy shadow-sm' : 'bg-white text-mv-deep-navy ring-1 ring-mv-border-soft hover:ring-mv-gold',
              )}
            >
              {m.label}
              <span className="block text-[11px] font-medium text-muted-foreground">{m.count} tour</span>
            </button>
          ))}
        </div>
      )}

      {options.pickups.length > 1 && (
        <div className="mt-4 flex items-center gap-3">
          <p className="flex shrink-0 items-center gap-1.5 text-sm font-bold text-mv-deep-navy">
            <MapPin className="size-4 text-mv-offer-red" /> {pickupText.stripTitle}
          </p>
          <div ref={strip} className="flex min-w-0 gap-2 overflow-x-auto p-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {options.pickups.map((o) => {
              const on = filters.pickup === o.value
              return (
                <button
                  key={o.value}
                  type="button"
                  aria-pressed={on}
                  onClick={() => update({ pickup: on ? undefined : o.value })}
                  className={cn(
                    'shrink-0 rounded-full px-4 py-2 text-sm font-bold transition-colors',
                    on ? 'bg-mv-journey-blue text-white shadow-sm' : 'bg-white text-mv-deep-navy ring-1 ring-mv-border-soft hover:ring-mv-journey-blue',
                  )}
                >
                  {fillPickupText(pickupText.stripChip, { area: o.label })}{' '}
                  <span className={cn('text-xs font-medium', on ? 'text-white/85' : 'text-muted-foreground')}>{o.count} tour</span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[280px_1fr]">
        <aside className="hidden lg:block">
          <div className="sticky top-28 rounded-3xl bg-white p-5 shadow-soft ring-1 ring-black/5">{filterPanel}</div>
        </aside>

        <div>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <p className="mr-2 text-sm text-muted-foreground">
              <strong className="text-mv-deep-navy">{results.length}</strong> tour
            </p>
            {active.map((g) => (
              <button
                key={g.key}
                type="button"
                onClick={() => update({ [g.key]: undefined })}
                className="flex items-center gap-1 rounded-full bg-mv-ice-blue px-3 py-1 text-xs font-semibold text-mv-royal"
              >
                {labelOf(g.key, filters[g.key]!)} <X className="size-3.5" />
              </button>
            ))}
            {(active.length > 0 || filters.q) && (
              <button type="button" onClick={() => {
                  writeUrl({})
                  setFilters({})
                  setLimit(PAGE_SIZE)
                }} className="text-xs font-semibold text-mv-offer-red underline">
                Xóa bộ lọc
              </button>
            )}
          </div>

          {results.length >= COMPARE_MIN && (
            <p className="mb-5 flex items-start gap-2.5 rounded-2xl bg-mv-ice-blue px-4 py-3 text-sm leading-relaxed text-mv-royal">
              <Scale className="mt-0.5 size-4 shrink-0" /> {compareText.listHint}
            </p>
          )}

          {results.length > 0 ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {results.slice(0, limit).map((tour, i) => (
                <TourCard
                  key={tour.id}
                  tour={tour}
                  priority={i < 3}
                  pickupNote={pickupNote(tour)}
                  popularity={tags[productTagKey(groupTourProductType(tour.market), tour.slug)]}
                  compare={{ checked: picked.includes(tour.id), disabled: picked.length >= COMPARE_MAX, onToggle: () => togglePick(tour), text: compareText }}
                />
              ))}
              {results.length > limit && (
                <button
                  type="button"
                  onClick={() => setLimit(limit + PAGE_SIZE)}
                  className="col-span-full mx-auto rounded-full bg-white px-6 py-3 font-semibold text-mv-journey-blue ring-1 ring-mv-journey-blue hover:bg-mv-ice-blue"
                >
                  {fillPickupText(pickupText.moreTours, { count: String(results.length - limit) })}
                </button>
              )}
            </div>
          ) : (
            <div className="rounded-3xl border border-dashed border-mv-border-soft bg-white p-10 text-center">
              <MascotArt variant="emptyList" className="mb-4" />
              <p className="font-display text-xl font-bold text-mv-deep-navy">{emptyTitle}</p>
              <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{emptyText}</p>
              <a href="#bao-gia" className="mt-5 inline-block rounded-full bg-mv-journey-blue px-5 py-2.5 text-sm font-semibold text-white">
                Gửi yêu cầu
              </a>
            </div>
          )}
        </div>
      </div>

      {pickedTours.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-50 border-t border-mv-border-soft bg-white/95 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(10,22,40,0.12)] backdrop-blur">
          <div className="container-mv flex flex-wrap items-center gap-3">
            <Scale className="hidden size-5 shrink-0 text-mv-journey-blue sm:block" />
            {/* Phone: names scroll sideways on their own row, buttons sit below. */}
            <div className="min-w-0 basis-full sm:flex-1 sm:basis-0">
              <ul className="flex gap-2 overflow-x-auto [scrollbar-width:none] sm:flex-wrap [&::-webkit-scrollbar]:hidden">
                {pickedTours.map((t) => (
                  <li key={t.id} className="flex max-w-[16rem] shrink-0 items-center gap-1 rounded-full bg-mv-ice-blue py-1 pr-1 pl-3 text-xs font-semibold text-mv-royal">
                    <span className="truncate">{t.name}</span>
                    <button type="button" onClick={() => togglePick(t)} aria-label={`Bỏ ${t.name}`} className="rounded-full p-0.5 hover:bg-white">
                      <X className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
              {pickedTours.length < COMPARE_MAX && (
                <p className="mt-1.5 text-xs text-foreground/75" role="status">
                  {pickedTours.length < COMPARE_MIN ? compareText.pickMore : compareText.canAddMore}
                </p>
              )}
            </div>
            <button type="button" onClick={() => setPicked([])} className="mr-auto text-xs font-semibold text-muted-foreground underline sm:mr-0">
              Bỏ chọn
            </button>
            {pickedTours.length >= COMPARE_MIN ? (
              <Link
                href={comparePageHref(pickedTours[0].market, pickedTours.map((t) => t.slug))}
                className="rounded-2xl bg-mv-journey-blue px-5 py-2.5 text-sm font-semibold text-white hover:bg-mv-royal"
              >
                So sánh {pickedTours.length} tour
              </Link>
            ) : (
              <span className="rounded-2xl bg-muted px-5 py-2.5 text-sm font-semibold text-muted-foreground">So sánh</span>
            )}
          </div>
        </div>
      )}

      {/* Phone filter sheet */}
      {panelOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true" aria-label="Bộ lọc tour">
          <button type="button" className="absolute inset-0 bg-black/40" aria-label="Đóng bộ lọc" onClick={() => setPanelOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
            <div className="mb-4 flex items-center justify-between">
              <p className="font-display text-lg font-bold text-mv-deep-navy">Bộ lọc</p>
              <button type="button" onClick={() => setPanelOpen(false)} aria-label="Đóng">
                <X className="size-6" />
              </button>
            </div>
            {filterPanel}
            <button
              type="button"
              onClick={() => setPanelOpen(false)}
              className="sticky bottom-0 mt-6 h-12 w-full rounded-2xl bg-mv-journey-blue font-semibold text-white"
            >
              Xem {results.length} tour
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
