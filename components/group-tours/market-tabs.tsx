'use client'

import { useEffect, useRef, useState } from 'react'
import { MapPin, Plane } from 'lucide-react'
import type { GroupTourMarket } from '@/modules/group-tours/schemas/group-tour.schema'
import { cn } from '@/lib/utils'

const ICON = { INTERNATIONAL: Plane, DOMESTIC: MapPin } as const

export type MarketTab = { market: GroupTourMarket; id: string; label: string; panel: React.ReactNode }

/**
 * Two buttons over the homepage tour block. Both lists are rendered on the
 * server and only shown or hidden here, so search engines read both, and a
 * link to "#tour-ghep-trong-nuoc" opens the right one.
 */
export function MarketTabs({ tabs, initial }: { tabs: MarketTab[]; initial: GroupTourMarket }) {
  const [active, setActive] = useState(initial)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])

  useEffect(() => {
    const sync = () => {
      const id = window.location.hash.slice(1)
      const target = tabs.find((t) => t.id === id)
      if (!target) return
      setActive(target.market)
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView())
    }
    sync()
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the ids never change; `tabs` is a new array on every render
  }, [])

  function onKeyDown(e: React.KeyboardEvent, i: number) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    e.preventDefault()
    const next = (i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length
    setActive(tabs[next].market)
    buttons.current[next]?.focus()
  }

  return (
    <>
      <div role="tablist" aria-label="Chọn loại tour ghép" className="flex w-full gap-1.5 rounded-full bg-white p-1.5 shadow-soft ring-1 ring-mv-border-soft sm:inline-flex sm:w-auto">
        {tabs.map((t, i) => {
          const Icon = ICON[t.market]
          const selected = t.market === active
          return (
            <button
              key={t.market}
              ref={(el) => {
                buttons.current[i] = el
              }}
              type="button"
              role="tab"
              id={`${t.id}-nut`}
              aria-selected={selected}
              aria-controls={t.id}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(t.market)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={cn(
                'inline-flex min-h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full px-3 text-[13px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-mv-journey-blue/50 sm:flex-none sm:px-6 sm:text-base',
                selected ? 'bg-mv-journey-blue text-white shadow-md' : 'text-mv-deep-navy hover:bg-mv-ice-blue',
              )}
            >
              <Icon className="hidden size-4 sm:block" aria-hidden /> {t.label}
            </button>
          )
        })}
      </div>
      {tabs.map((t) => (
        <div key={t.market} role="tabpanel" id={t.id} aria-labelledby={`${t.id}-nut`} hidden={t.market !== active} className="mt-7 scroll-mt-40">
          {t.panel}
        </div>
      ))}
    </>
  )
}
