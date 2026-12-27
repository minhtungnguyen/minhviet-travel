import Link from 'next/link'
import { cn } from '@/lib/utils'

export interface ListStat {
  key: string
  label: string
  value: number
  href: string
  active: boolean
  /** Yellow while the number is above 0: something to fill in. */
  warn?: boolean
}

/** The numbers above an Admin list. Each one is a link that applies its filter. Phone: scrolls sideways. */
export function ListStats({ stats }: { stats: ListStat[] }) {
  return (
    <div className="flex gap-2.5 overflow-x-auto p-0.5 md:grid md:overflow-visible" style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}>
      {stats.map((stat) => {
        const warn = stat.warn && stat.value > 0
        return (
          <Link
            key={stat.key}
            href={stat.href}
            aria-current={stat.active ? 'true' : undefined}
            className={cn(
              'min-w-32 shrink-0 rounded-xl border px-3.5 py-2.5 transition-colors hover:border-primary md:min-w-0',
              warn ? 'border-amber-300 bg-amber-50' : 'border-border bg-card',
              stat.active && 'border-primary ring-1 ring-primary',
            )}
          >
            <span className={cn('block text-2xl font-bold leading-tight', warn ? 'text-amber-700' : 'text-foreground')}>{stat.value.toLocaleString('vi-VN')}</span>
            <span className="block text-sm text-foreground">{stat.label}</span>
          </Link>
        )
      })}
    </div>
  )
}
