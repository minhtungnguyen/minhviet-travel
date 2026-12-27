import { SEAT_STATUS_LABELS, type SheetSeats } from '@/lib/supplier-sheets/model'
import { cn } from '@/lib/utils'

const TONE = { OPEN: 'bg-emerald-50 text-emerald-800', LIMITED: 'bg-amber-100 text-amber-900', PAUSED: 'bg-orange-100 text-orange-900', FULL: 'bg-red-100 text-red-800', NONE: 'bg-muted text-muted-foreground' }

/** "Còn nhận 15/25": staff only, the website shows the status alone. */
export function SeatBadge({ seats, date }: { seats: Omit<SheetSeats, 'text'> & { text?: string }; date?: string }) {
  const { status, total, left, text } = seats
  const cancelled = text && /h[ủu]y/i.test(text)
  const count = cancelled ? 'họ ghi hủy chuyến' : left ? `còn ${left}${total !== undefined ? `/${total}` : ''}` : total !== undefined ? `tổng ${total}` : ''
  return (
    <span title={text && `Họ ghi: ${text}`} className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs tabular-nums', TONE[status ?? 'NONE'])}>
      {date && <b>{date}</b>}
      {[status ? SEAT_STATUS_LABELS[status] : 'Chưa rõ', count].filter(Boolean).join(', ')}
    </span>
  )
}
