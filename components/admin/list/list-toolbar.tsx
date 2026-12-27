'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'
import { Loader2, Search, SlidersHorizontal, X } from 'lucide-react'
import { listHref, type ListNavigate, type ListQuery } from '@/lib/admin-list/core'
import { cn } from '@/lib/utils'

export interface ListOption {
  value: string
  label: string
}

/** One filter. '' (the first line, `allLabel`) = not filtered. */
export interface ListSelect {
  param: string
  label: string
  allLabel: string
  options: ListOption[]
  /** Phone sheet: buttons instead of a dropdown, for short lists. */
  pills?: boolean
  /** Order of the rows, not a filter: no "✕" tag, not counted, kept by "Xóa bộ lọc". */
  sort?: boolean
  /** Only in the phone sheet: on a computer the stat cards do this. */
  phoneOnly?: boolean
  /** This option opens two date boxes. */
  range?: { option: string; from: string; to: string }
}

export interface ListChips {
  param: string
  label: string
  allLabel: string
  allCount: number
  options: (ListOption & { count: number })[]
  /** How many are shown as buttons; the rest go in the "… khác" dropdown. */
  shown?: number
  moreLabel: string
}

const dmy = (iso?: string) => iso?.split('-').reverse().join('/')

/**
 * Search box, filters and quick buttons of an Admin list. Every choice becomes
 * a new address; the server page reads it and sends the rows, so the list, the
 * address and "Quay lại" always agree. Phone: the filters open in a sheet and
 * apply together.
 */
export function ListToolbar({
  basePath,
  query,
  placeholder,
  selects,
  chips,
  sheetTitle,
  navigate,
}: {
  basePath: string
  query: ListQuery
  placeholder: string
  selects: ListSelect[]
  chips?: ListChips
  sheetTitle: string
  navigate?: ListNavigate
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [q, setQ] = useState(query.q ?? '')
  const [sheetOpen, setSheetOpen] = useState(false)
  const open: ListNavigate = (href, replace) => {
    if (navigate) navigate(href, replace)
    else startTransition(() => router[replace ? 'replace' : 'push'](href, { scroll: false }))
  }
  const go = (change: ListQuery) => open(listHref(basePath, query, change))

  // Keep the box in step when the address changes from elsewhere (stat card, "Xóa bộ lọc").
  const [syncedQ, setSyncedQ] = useState(query.q ?? '')
  if ((query.q ?? '') !== syncedQ) {
    setSyncedQ(query.q ?? '')
    setQ(query.q ?? '')
  }
  // Search once typing has stopped. The newest address is read when the timer
  // fires, so a filter picked meanwhile is kept. `replace`: no history entry per word.
  const wait = navigate ? 0 : 350
  const latest = useRef({ basePath, query, open })
  useEffect(() => {
    latest.current = { basePath, query, open }
  })
  useEffect(() => {
    const text = q.trim()
    if (text === (latest.current.query.q ?? '')) return
    const timer = setTimeout(() => {
      const now = latest.current
      now.open(listHref(now.basePath, now.query, { q: text || undefined }), true)
    }, wait)
    return () => clearTimeout(timer)
  }, [q, wait])

  // Phone: the chips scroll sideways. Opening a shared link shows the chosen one.
  const chipRow = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const row = chipRow.current
    const chosen = row?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (row && chosen) row.scrollLeft = chosen.offsetLeft - row.offsetLeft - 16
  }, [])

  const filters = selects.filter((s) => !s.sort)
  const cleared: ListQuery = { q: undefined, ...(chips && { [chips.param]: undefined }) }
  for (const s of filters) Object.assign(cleared, { [s.param]: undefined }, s.range && { [s.range.from]: undefined, [s.range.to]: undefined })

  const tags: { label: string; clear: ListQuery }[] = []
  if (query.q) tags.push({ label: `Tìm: “${query.q}”`, clear: { q: undefined } })
  const chosenChip = chips && query[chips.param]
  if (chips && chosenChip) tags.push({ label: `${chips.label}: ${chips.options.find((o) => o.value === chosenChip)?.label ?? chosenChip}`, clear: { [chips.param]: undefined } })
  for (const s of filters) {
    const value = query[s.param]
    if (!value) continue
    if (s.range && value === s.range.option) {
      const [from, to] = [dmy(query[s.range.from]), dmy(query[s.range.to])]
      const text = from && to ? `${from} – ${to}` : from ? `từ ${from}` : to ? `đến ${to}` : 'chưa chọn ngày'
      tags.push({ label: `${s.label}: ${text}`, clear: { [s.param]: undefined, [s.range.from]: undefined, [s.range.to]: undefined } })
    } else tags.push({ label: `${s.label}: ${s.options.find((o) => o.value === value)?.label ?? value}`, clear: { [s.param]: undefined } })
  }
  const inSheet = filters.filter((s) => query[s.param]).length

  const desktop = selects.filter((s) => !s.phoneOnly)
  const range = selects.find((s) => s.range && query[s.param] === s.range.option)?.range
  // Leaving the date range also drops its two dates.
  const pickSelect = (s: ListSelect, value: string): ListQuery => ({
    [s.param]: value || undefined,
    ...(s.range && value !== s.range.option && { [s.range.from]: undefined, [s.range.to]: undefined }),
  })

  const shownChips = chips ? chips.options.slice(0, chips.shown ?? 7) : []
  const moreChips = chips ? chips.options.slice(chips.shown ?? 7) : []
  const chipClass = (active: boolean) =>
    cn('shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-sm', active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background hover:border-primary')

  return (
    <div className="space-y-2.5">
      <div className="space-y-2.5 rounded-xl border border-border bg-card p-2.5">
        <div className="flex gap-2">
          <label className="relative block min-w-0 flex-[2]">
            <span className="sr-only">{placeholder}</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              type="search"
              value={q}
              maxLength={80}
              onChange={(event) => setQ(event.target.value)}
              placeholder={placeholder}
              title="Gõ không dấu cũng được"
              className="h-10 w-full rounded-lg border border-border bg-background pl-9 pr-8 text-sm outline-none focus:border-primary"
            />
            {pending && <Loader2 className="absolute right-2.5 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" aria-label="Đang tải" />}
          </label>
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className={cn('inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold md:hidden', inSheet ? 'border-primary bg-secondary' : 'border-border bg-background')}
          >
            <SlidersHorizontal className="size-4" aria-hidden /> Lọc{inSheet ? ` (${inSheet})` : ''}
          </button>
          {desktop.map((s) => (
            <Dropdown key={s.param} select={s} value={query[s.param] ?? ''} onChange={(value) => go(pickSelect(s, value))} className="hidden flex-1 md:block" />
          ))}
        </div>
        {range && (
          <div className="hidden md:block">
            <DateRange from={query[range.from]} to={query[range.to]} onChange={(from, to) => go({ [range.from]: from, [range.to]: to })} />
          </div>
        )}
        {chips && (
          <div ref={chipRow} className="flex gap-1.5 overflow-x-auto pb-0.5 md:flex-wrap" role="group" aria-label={chips.label}>
            <button type="button" aria-pressed={!chosenChip} onClick={() => go({ [chips.param]: undefined })} className={chipClass(!chosenChip)}>
              {chips.allLabel} <b className="font-semibold">{chips.allCount.toLocaleString('vi-VN')}</b>
            </button>
            {shownChips.map((o) => (
              <button key={o.value} type="button" aria-pressed={chosenChip === o.value} onClick={() => go({ [chips.param]: chosenChip === o.value ? undefined : o.value })} className={cn(chipClass(chosenChip === o.value), o.count === 0 && chosenChip !== o.value && 'text-muted-foreground')}>
                {o.label} <b className="font-semibold">{o.count.toLocaleString('vi-VN')}</b>
              </button>
            ))}
            {moreChips.length > 0 && (
              <select
                aria-label={chips.moreLabel}
                value={moreChips.some((o) => o.value === chosenChip) ? chosenChip : ''}
                onChange={(event) => go({ [chips.param]: event.target.value || undefined })}
                className={cn(chipClass(moreChips.some((o) => o.value === chosenChip)), 'max-w-56')}
              >
                <option value="">{chips.moreLabel}</option>
                {moreChips.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label} ({o.count})
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
      </div>

      {tags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-sm">
          {tags.map((tag) => (
            <button
              key={tag.label}
              type="button"
              onClick={() => go(tag.clear)}
              aria-label={`Bỏ lọc ${tag.label}`}
              className="inline-flex items-center gap-1 rounded-lg bg-secondary px-2.5 py-1 font-medium text-secondary-foreground hover:bg-secondary/70"
            >
              {tag.label} <X className="size-3.5" aria-hidden />
            </button>
          ))}
          <button type="button" onClick={() => go(cleared)} className="px-1 font-medium text-primary underline underline-offset-2">
            Xóa bộ lọc
          </button>
        </div>
      )}

      {sheetOpen && (
        <FilterSheet
          title={sheetTitle}
          selects={selects}
          query={query}
          onClose={() => setSheetOpen(false)}
          onApply={(change) => {
            setSheetOpen(false)
            go(change)
          }}
          pickSelect={pickSelect}
        />
      )}
    </div>
  )
}

function Dropdown({ select, value, onChange, className }: { select: ListSelect; value: string; onChange: (value: string) => void; className?: string }) {
  return (
    <select
      aria-label={select.label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={cn('h-10 min-w-0 rounded-lg border px-2.5 text-sm', value && !select.sort ? 'border-primary bg-secondary font-semibold' : 'border-border bg-background', className)}
    >
      <option value="">{select.allLabel}</option>
      {select.options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
}

function DateRange({ from, to, onChange }: { from?: string; to?: string; onChange: (from?: string, to?: string) => void }) {
  const box = 'h-10 rounded-lg border border-border bg-background px-2.5 text-sm'
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
      <label className="inline-flex items-center gap-1.5">
        Đi từ <input type="date" value={from ?? ''} max={to} onChange={(e) => onChange(e.target.value || undefined, to)} className={box} />
      </label>
      <label className="inline-flex items-center gap-1.5">
        đến <input type="date" value={to ?? ''} min={from} onChange={(e) => onChange(from, e.target.value || undefined)} className={box} />
      </label>
    </div>
  )
}

/** Phone: every filter in a sheet from the bottom, applied together. */
function FilterSheet({
  title,
  selects,
  query,
  onClose,
  onApply,
  pickSelect,
}: {
  title: string
  selects: ListSelect[]
  query: ListQuery
  onClose: () => void
  onApply: (change: ListQuery) => void
  pickSelect: (select: ListSelect, value: string) => ListQuery
}) {
  const [draft, setDraft] = useState<ListQuery>(query)
  const set = (change: ListQuery) => setDraft((d) => ({ ...d, ...change }))
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    panel.current?.focus()
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const params = selects.flatMap((s) => [s.param, ...(s.range ? [s.range.from, s.range.to] : [])])
  const only = (source: ListQuery) => Object.fromEntries(params.map((p) => [p, source[p]]))
  const pill = (active: boolean) => cn('rounded-full border px-3 py-1.5 text-sm', active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background')

  return (
    <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Đóng bộ lọc" className="absolute inset-0 bg-primary/40" onClick={onClose} />
      <div ref={panel} tabIndex={-1} className="absolute inset-x-0 bottom-0 max-h-[88dvh] overflow-y-auto rounded-t-2xl bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl outline-none">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Đóng" className="rounded-full p-1.5 hover:bg-secondary">
            <X className="size-5" />
          </button>
        </div>
        <div className="mt-2 space-y-3.5">
          {selects.map((s) => (
            <div key={s.param}>
              <p className="mb-1.5 text-xs font-medium text-muted-foreground">{s.label}</p>
              {s.pills ? (
                <div className="flex flex-wrap gap-1.5">
                  {[{ value: '', label: s.allLabel }, ...s.options].map((o) => (
                    <button key={o.value} type="button" aria-pressed={(draft[s.param] ?? '') === o.value} className={pill((draft[s.param] ?? '') === o.value)} onClick={() => set(pickSelect(s, o.value))}>
                      {o.label}
                    </button>
                  ))}
                </div>
              ) : (
                <Dropdown select={s} value={draft[s.param] ?? ''} onChange={(value) => set(pickSelect(s, value))} className="w-full" />
              )}
              {s.range && draft[s.param] === s.range.option && (
                <div className="mt-2">
                  <DateRange from={draft[s.range.from]} to={draft[s.range.to]} onChange={(from, to) => set({ [s.range!.from]: from, [s.range!.to]: to })} />
                </div>
              )}
            </div>
          ))}
        </div>
        <div className="mt-5 flex gap-2">
          <button type="button" onClick={() => onApply(Object.fromEntries(params.map((p) => [p, undefined])))} className="h-11 flex-1 rounded-lg border border-border text-sm font-semibold">
            Xóa lọc
          </button>
          <button type="button" onClick={() => onApply(only(draft))} className="h-11 flex-[2] rounded-lg bg-primary text-sm font-semibold text-primary-foreground">
            Xem kết quả
          </button>
        </div>
      </div>
    </div>
  )
}
