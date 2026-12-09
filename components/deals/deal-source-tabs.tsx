'use client'

import { useEffect, useRef, useState } from 'react'
import { Building2, Handshake, LayoutGrid, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'

export type DealSourceKey = 'all' | 'own' | 'supplier' | 'partner'

export type DealSourceTab = { key: DealSourceKey; label: string; count: number }

/** Address bar hash of each tab, so a tab can be shared ("/uu-dai#nha-cung-cap"). Old anchors still work. */
const HASH: Record<DealSourceKey, string> = { all: '', own: 'minh-viet', supplier: 'nha-cung-cap', partner: 'doi-tac' }
const FROM_HASH: Record<string, DealSourceKey> = {
  'minh-viet': 'own',
  'uu-dai-dang-chay': 'own',
  'nha-cung-cap': 'supplier',
  'uu-dai-nha-cung-cap': 'supplier',
  'doi-tac': 'partner',
  'uu-dai-doi-tac': 'partner',
}

const STYLE: Record<DealSourceKey, { icon: typeof Sparkles; tile: string; active: string }> = {
  all: { icon: LayoutGrid, tile: 'from-[#334155] to-[#0f172a]', active: 'bg-mv-deep-navy text-white ring-mv-deep-navy' },
  own: { icon: Sparkles, tile: 'from-[#ff4d2e] to-[#e8630a]', active: 'bg-gradient-to-r from-[#ff4d2e] to-[#e8630a] text-white ring-[#e8630a]' },
  supplier: { icon: Building2, tile: 'from-[#14b8a6] to-[#0f766e]', active: 'bg-gradient-to-r from-[#14b8a6] to-[#0f766e] text-white ring-[#0f766e]' },
  partner: { icon: Handshake, tile: 'from-[#1677d2] to-[#0ea5e9]', active: 'bg-gradient-to-r from-[#1677d2] to-[#0ea5e9] text-white ring-[#1677d2]' },
}

/**
 * Filter tabs under the hero of /uu-dai: Tất cả / Minh Việt / Nhà cung cấp /
 * Đối tác. The three blocks are rendered on the server and only shown or
 * hidden here, so the page still works (all blocks visible) without JS.
 */
export function DealSourceTabs({ tabs, sections }: { tabs: DealSourceTab[]; sections: Partial<Record<Exclude<DealSourceKey, 'all'>, React.ReactNode>> }) {
  const [active, setActive] = useState<DealSourceKey>('all')

  useEffect(() => {
    const sync = () => {
      const id = window.location.hash.slice(1)
      const fromHash = FROM_HASH[id]
      if (!fromHash || !tabs.some((t) => t.key === fromHash)) return
      setActive((prev) => {
        // An in-page link (e.g. the hero button "#uu-dai-dang-chay") to a hidden block shows it, then scrolls there.
        if (prev !== 'all' && prev !== fromHash) requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView())
        return prev === 'all' && id.startsWith('uu-dai-') ? prev : fromHash
      })
    }
    sync()
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [tabs])

  // On phones the tab row scrolls sideways: keep the chosen tab in view.
  const listRef = useRef<HTMLUListElement>(null)
  useEffect(() => {
    const list = listRef.current
    const tab = list?.querySelector<HTMLElement>('[aria-selected="true"]')
    if (!list || !tab) return
    const left = tab.offsetLeft - list.offsetLeft - 16
    if (left < list.scrollLeft || left + tab.offsetWidth > list.scrollLeft + list.clientWidth) list.scrollTo({ left: Math.max(0, left), behavior: 'smooth' })
  }, [active])

  function choose(key: DealSourceKey) {
    setActive(key)
    const hash = HASH[key]
    window.history.replaceState(null, '', hash ? `#${hash}` : window.location.pathname + window.location.search)
  }

  const order: Exclude<DealSourceKey, 'all'>[] = ['own', 'supplier', 'partner']

  return (
    <>
      <nav aria-label="Lọc ưu đãi theo nguồn" className="border-b border-slate-100 bg-white pb-5 pt-8 lg:pt-10">
        <div className="container-mv">
          <ul ref={listRef} className="relative -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="tablist">
            {tabs.map((t) => {
              const s = STYLE[t.key]
              const Icon = s.icon
              const selected = active === t.key
              return (
                <li key={t.key} className="shrink-0">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => choose(t.key)}
                    className={cn(
                      'inline-flex items-center gap-2.5 rounded-full py-2 pl-2 pr-4 text-sm font-bold ring-1 transition sm:text-base',
                      selected ? cn(s.active, 'shadow-[0_10px_24px_-14px_rgb(7_29_58/0.7)]') : 'bg-white text-mv-deep-navy ring-slate-200 hover:bg-slate-50',
                    )}
                  >
                    <span className={cn('grid size-8 place-items-center rounded-full text-white', selected ? 'bg-white/20' : cn('bg-gradient-to-br', s.tile))}>
                      <Icon className="size-4" aria-hidden />
                    </span>
                    {t.label}
                    <span className={cn('rounded-full px-2 py-0.5 text-xs', selected ? 'bg-white/25' : 'bg-slate-100')}>{t.count}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      </nav>
      {order.map((key) =>
        sections[key] ? (
          <div key={key} hidden={active !== 'all' && active !== key}>
            {sections[key]}
          </div>
        ) : null,
      )}
    </>
  )
}
