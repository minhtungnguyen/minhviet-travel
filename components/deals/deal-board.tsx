'use client'

import { useMemo, useState } from 'react'
import { DealCard } from '@/components/deals/deal-card'
import type { ShareLabels } from '@/components/comments/share-button'
import { DEAL_GROUPS } from '@/lib/deals/deal-config'
import type { PublicDeal } from '@/lib/deals/deals-public'
import type { DealGroup } from '@/modules/content/schemas/deal.schema'
import { cn } from '@/lib/utils'

/**
 * Running + upcoming deals with group filter chips. Chips only show groups
 * that currently have a deal, so a visitor never lands on an empty filter.
 * The card renders server-side; filtering just hides cards.
 */
export function DealBoard({ deals, serverNow, share }: { deals: PublicDeal[]; serverNow: string; share?: ShareLabels | null }) {
  const [active, setActive] = useState<DealGroup | 'all'>('all')
  const groups = useMemo(() => DEAL_GROUPS.filter((g) => deals.some((d) => d.deal.group === g.key)), [deals])
  const shown = active === 'all' ? deals : deals.filter((d) => d.deal.group === active)

  return (
    <div>
      {groups.length > 1 && (
        <div className="-mx-4 mb-8 flex gap-2.5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:px-0" role="tablist" aria-label="Lọc theo nhóm ưu đãi">
          <Chip selected={active === 'all'} onClick={() => setActive('all')} count={deals.length}>
            Tất cả
          </Chip>
          {groups.map((g) => (
            <Chip key={g.key} selected={active === g.key} onClick={() => setActive(g.key)} count={deals.filter((d) => d.deal.group === g.key).length} dot={g.dot}>
              {g.label}
            </Chip>
          ))}
        </div>
      )}

      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
        {shown.map((item) => (
          <DealCard key={item.key} item={item} serverNow={serverNow} share={share} />
        ))}
      </div>
    </div>
  )
}

function Chip({
  selected,
  onClick,
  count,
  dot,
  children,
}: {
  selected: boolean
  onClick: () => void
  count: number
  dot?: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      onClick={onClick}
      className={cn(
        'inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition',
        selected
          ? 'bg-gradient-to-r from-[#ff4d2e] to-[#e8630a] text-white shadow-[0_8px_20px_-10px_rgb(232_99_10/0.9)]'
          : 'bg-white text-mv-deep-navy ring-1 ring-[#ffd9cc] hover:bg-[#fff4ef]',
      )}
    >
      {dot && !selected && <span className={cn('size-2 rounded-full', dot)} aria-hidden />}
      {children}
      <span className={cn('rounded-full px-1.5 text-xs', selected ? 'bg-white/25' : 'bg-[#fff1ea] text-[#c2410c]')}>{count}</span>
    </button>
  )
}
