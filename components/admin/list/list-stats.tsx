import Link from 'next/link'
import type { LucideIcon } from 'lucide-react'
import { navigateWith, type ListNavigate } from '@/lib/admin-list/core'
import { cn } from '@/lib/utils'

export interface ListStat {
  key: string
  label: string
  value: number
  href: string
  active: boolean
  /** Yellow while the number is above 0: something to fill in. */
  warn?: boolean
  /** Computer only, both of them. */
  hint?: string
  Icon?: LucideIcon
}

/** The numbers above an Admin list. Each one is a link that applies its filter. Phone: up to three share the width, more scroll sideways. */
export function ListStats({ stats, navigate }: { stats: ListStat[]; navigate?: ListNavigate }) {
  const few = stats.length <= 3
  return (
    <div className={cn('gap-2.5 p-0.5', few ? 'grid' : 'flex overflow-x-auto md:grid md:overflow-visible')} style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}>
      {stats.map((stat) => {
        const warn = stat.warn && stat.value > 0
        return (
          <Link
            key={stat.key}
            href={stat.href}
            onNavigate={navigate && navigateWith(navigate, stat.href)}
            aria-current={stat.active ? 'true' : undefined}
            className={cn(
              'flex items-start justify-between gap-2 rounded-xl border py-2.5 transition-colors hover:border-primary md:min-w-0',
              few ? 'min-w-0 px-2.5 md:px-3.5' : 'min-w-32 shrink-0 px-3.5',
              warn ? 'border-amber-300 bg-amber-50' : 'border-border bg-card',
              stat.active && 'border-primary ring-1 ring-primary',
            )}
          >
            <span className="min-w-0">
              <span className={cn('block text-2xl font-bold leading-tight', warn ? 'text-amber-700' : 'text-foreground')}>{stat.value.toLocaleString('vi-VN')}</span>
              <span className={cn('block text-foreground', few ? 'text-xs md:text-sm' : 'text-sm')}>{stat.label}</span>
              {stat.hint && <span className="hidden text-xs text-muted-foreground md:block">{stat.hint}</span>}
            </span>
            {stat.Icon && <stat.Icon className="hidden size-5 shrink-0 text-muted-foreground md:block" aria-hidden />}
          </Link>
        )
      })}
    </div>
  )
}
