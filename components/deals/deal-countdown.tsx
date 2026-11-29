'use client'

import { useEffect, useState } from 'react'
import { countdownTo } from '@/lib/deals/deal-status'
import { cn } from '@/lib/utils'

/**
 * Ticking countdown to a deal's deadline (or start, for upcoming deals).
 * The first render uses `serverNow` so server HTML and hydration match;
 * the clock starts after mount.
 */
export function DealCountdown({
  target,
  serverNow,
  size = 'md',
  label,
  endedLabel = 'Đã kết thúc',
  className,
}: {
  target: string
  serverNow: string
  size?: 'sm' | 'md' | 'lg'
  label?: string
  endedLabel?: string
  className?: string
}) {
  const [now, setNow] = useState(() => new Date(serverNow))

  useEffect(() => {
    const tick = () => setNow(new Date())
    const first = window.setTimeout(tick, 0) // catch up with the real clock right after hydration
    const id = window.setInterval(tick, 1000)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(id)
    }
  }, [])

  const c = countdownTo(target, now)
  if (c.totalMs === 0) {
    return <span className={cn('inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-600', className)}>{endedLabel}</span>
  }

  const units = [
    { value: c.days, unit: 'ngày' },
    { value: c.hours, unit: 'giờ' },
    { value: c.minutes, unit: 'phút' },
    { value: c.seconds, unit: 'giây' },
  ]

  const box = {
    sm: 'min-w-[2.4rem] px-1.5 py-1 text-base',
    md: 'min-w-[3rem] px-2 py-1.5 text-xl',
    lg: 'min-w-[4.2rem] px-3 py-2.5 text-3xl sm:text-4xl',
  }[size]

  return (
    <div className={cn('flex flex-col gap-1.5', className)} role="timer" aria-live="off" aria-label={`${label ?? 'Còn'} ${c.days} ngày ${c.hours} giờ ${c.minutes} phút`}>
      {label && <span className={cn('font-semibold uppercase tracking-wide text-[#b42318]', size === 'lg' ? 'text-sm' : 'text-[11px]')}>{label}</span>}
      <div className="flex items-start gap-1.5">
        {units.map((u, i) => (
          <div key={u.unit} className="flex items-start gap-1.5">
            <div className="flex flex-col items-center">
              <span className={cn('rounded-lg bg-white text-center font-display font-extrabold tabular-nums text-[#d92d20] shadow-sm ring-1 ring-[#fecaca]', box)}>
                {String(u.value).padStart(2, '0')}
              </span>
              <span className={cn('mt-1 text-mv-slate', size === 'lg' ? 'text-xs' : 'text-[10px]')}>{u.unit}</span>
            </div>
            {i < units.length - 1 && <span className={cn('font-bold text-[#f87171]', size === 'lg' ? 'pt-2 text-2xl' : 'pt-1 text-base')}>:</span>}
          </div>
        ))}
      </div>
    </div>
  )
}
