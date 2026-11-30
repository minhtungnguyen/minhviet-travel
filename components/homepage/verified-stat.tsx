import type { VerifiedStat as VerifiedStatType } from '@/types/cms'
import { cn } from '@/lib/utils'

/** "50" + "+" → "50+"; "2013" stays a plain year; `valueText` wins as written. */
export function formatVerifiedStat(stat: VerifiedStatType): { main: string; suffix: string } {
  if (stat.valueText) return { main: stat.valueText, suffix: '' }
  if (stat.display === 'year') return { main: String(stat.value), suffix: '' }
  return { main: stat.value.toLocaleString('vi-VN'), suffix: stat.suffix ?? '' }
}

/**
 * Every stat rendered on the homepage goes through this component.
 *
 * Brief item 03: the number is printed in its final form from the first
 * paint. No count-up from 0, so a slow device, a screenshot or a crawler
 * never sees "0+" and the figure never "jumps". `valueText` covers ranges
 * and labels that are not a single number ("20 – 300", "24/7").
 *
 * Source/asOf stays in the data (and as a hover title) for internal
 * verification; it is not printed under every number on a customer page.
 */
export function VerifiedStat({
  stat,
  onDark = false,
  className,
}: {
  stat: VerifiedStatType
  onDark?: boolean
  className?: string
}) {
  const { main, suffix } = formatVerifiedStat(stat)
  return (
    <div className={className} title={`Nguồn: ${stat.source} · ${stat.asOf}`}>
      <p
        className={cn(
          'font-display text-3xl font-extrabold tracking-tight sm:text-4xl',
          onDark ? 'text-paper' : 'text-mv-brand-blue',
        )}
      >
        {main}
        {suffix && <span className={onDark ? 'text-mv-gold-light' : 'text-mv-gold'}>{suffix}</span>}
      </p>
      <p className={cn('mt-1 text-sm', onDark ? 'text-paper/60' : 'text-muted-foreground')}>
        {stat.label}
      </p>
    </div>
  )
}
