'use client'

import { useState } from 'react'
import { SlidersHorizontal, Star, X } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface HotelFilterOption {
  value: string
  label: string
  count: number
}

export interface HotelFilterGroups {
  types: HotelFilterOption[]
  stars: HotelFilterOption[]
  suitable: HotelFilterOption[]
  facets: HotelFilterOption[]
}

export interface HotelFilterText {
  title: string
  propertyType: string
  stars: string
  suitableFor: string
  available: string
  reset: string
  empty: string
  matching: string
}

type Selected = { types: string[]; stars: string[]; suitable: string[]; facets: string[] }
const NONE: Selected = { types: [], stars: [], suitable: [], facets: [] }

const words = (value: string | undefined) => (value ? value.split(' ').filter(Boolean) : [])

/** Shows/hides the server-rendered cards, then the areas and regions left empty. Returns how many cards match. */
function applyFilter(containerId: string, selected: Selected) {
  const root = document.getElementById(containerId)
  if (!root) return 0
  let shown = 0
  root.querySelectorAll<HTMLElement>('[data-hotel-card]').forEach((card) => {
    const ok =
      (selected.types.length === 0 || selected.types.includes(card.dataset.type ?? '')) &&
      (selected.stars.length === 0 || selected.stars.includes(card.dataset.stars ?? '')) &&
      (selected.suitable.length === 0 || words(card.dataset.suit).some((key) => selected.suitable.includes(key))) &&
      selected.facets.every((key) => words(card.dataset.facets).includes(key))
    card.hidden = !ok
    if (ok) shown++
  })
  root.querySelectorAll<HTMLElement>('[data-area-section]').forEach((section) => {
    const cards = section.querySelectorAll<HTMLElement>('[data-hotel-card]')
    section.hidden = cards.length > 0 && Array.from(cards).every((card) => card.hidden)
  })
  root.querySelectorAll<HTMLElement>('[data-region]').forEach((region) => {
    const sections = region.querySelectorAll<HTMLElement>('[data-area-section]')
    region.hidden = sections.length > 0 && Array.from(sections).every((section) => section.hidden)
  })
  return shown
}

function Group({
  title,
  options,
  chosen,
  onToggle,
  stars = false,
}: {
  title: string
  options: HotelFilterOption[]
  chosen: string[]
  onToggle: (value: string) => void
  stars?: boolean
}) {
  if (options.length === 0) return null
  return (
    <div className="min-w-0">
      <p className="text-xs font-semibold tracking-wide text-mv-deep-navy/70 uppercase">{title}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((option) => {
          const on = chosen.includes(option.value)
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={on}
              onClick={() => onToggle(option.value)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium ring-1 transition-colors',
                on ? 'bg-mv-deep-navy text-white ring-mv-deep-navy' : 'bg-white text-mv-deep-navy ring-mv-border-soft hover:ring-orange-300',
              )}
            >
              {stars && /^\d$/.test(option.value) ? (
                <span className="inline-flex items-center gap-0.5" aria-label={option.label}>
                  {Array.from({ length: Number(option.value) }, (_, i) => (
                    <Star key={i} className={cn('size-3.5 fill-current', on ? 'text-amber-300' : 'text-gold')} />
                  ))}
                </span>
              ) : (
                option.label
              )}
              <span className={cn('text-xs', on ? 'text-white/70' : 'text-muted-foreground')}>({option.count})</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/**
 * Filters on /hotels (design 15/12/2026). The server renders every card
 * (good for Google and for visitors without JavaScript); this panel only
 * hides the cards, areas and regions that do not match. Each card carries
 * data-type / data-stars / data-suit / data-facets from its spec card.
 * Inside a group the options are OR, between groups AND.
 */
export function HotelFilterPanel({ groups, text, containerId }: { groups: HotelFilterGroups; text: HotelFilterText; containerId: string }) {
  const [selected, setSelected] = useState<Selected>(NONE)
  const [visible, setVisible] = useState<number | null>(null)
  const active = Object.values(selected).some((list) => list.length > 0)

  const update = (next: Selected) => {
    setSelected(next)
    const shown = applyFilter(containerId, next)
    setVisible(Object.values(next).some((list) => list.length > 0) ? shown : null)
  }
  const toggle = (group: keyof Selected) => (value: string) =>
    update({ ...selected, [group]: selected[group].includes(value) ? selected[group].filter((v) => v !== value) : [...selected[group], value] })

  return (
    <div className="rounded-2xl bg-orange-50/60 p-5 ring-1 ring-orange-100 sm:p-6" data-testid="hotel-filter-panel">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 font-display text-lg font-bold text-mv-deep-navy">
          <SlidersHorizontal className="size-5 text-orange-500" /> {text.title}
        </p>
        <div className="flex items-center gap-3 text-sm">
          {visible !== null && (
            <span className="font-medium text-mv-deep-navy" aria-live="polite">
              {visible} {text.matching}
            </span>
          )}
          {active && (
            <button type="button" onClick={() => update(NONE)} className="inline-flex items-center gap-1 font-semibold text-orange-700 hover:underline">
              <X className="size-4" /> {text.reset}
            </button>
          )}
        </div>
      </div>
      <div className="mt-4 grid gap-5 md:grid-cols-2">
        <Group title={text.propertyType} options={groups.types} chosen={selected.types} onToggle={toggle('types')} />
        <Group title={text.stars} options={groups.stars} chosen={selected.stars} onToggle={toggle('stars')} stars />
        <Group title={text.suitableFor} options={groups.suitable} chosen={selected.suitable} onToggle={toggle('suitable')} />
        <Group title={text.available} options={groups.facets} chosen={selected.facets} onToggle={toggle('facets')} />
      </div>
      {visible === 0 && <p className="mt-4 rounded-xl bg-white p-4 text-sm text-mv-deep-navy/80">{text.empty}</p>}
    </div>
  )
}
