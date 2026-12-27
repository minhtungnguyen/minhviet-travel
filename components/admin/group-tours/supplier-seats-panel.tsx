import { SeatBadge } from '@/components/admin/suppliers/seat-badge'
import { formatVnDate } from '@/lib/suppliers/documents/model'
import { isFresh, SEATS_FRESH_DAYS, type TourSeats } from '@/lib/supplier-sheets/seats'

/** What the supplier's table says about seats, for whoever answers the customer. Nothing to edit here. */
export function SupplierSeatsPanel({ seats, webDates, now }: { seats: TourSeats[]; webDates: string[]; now: number }) {
  if (!seats.length) return null
  const checkedAt = seats.reduce((max, s) => (s.checkedAt > max ? s.checkedAt : max), '')
  const missing = seats.filter((s) => !webDates.includes(s.date)).length
  return (
    <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      <h2 className="font-semibold">Số chỗ nhà cung cấp báo</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Đọc từ bảng của nhà cung cấp ngày {formatVnDate(new Date(Date.parse(checkedAt) + 7 * 3_600_000).toISOString().slice(0, 10))}. Web chỉ ghi tình trạng, không ghi con số. Vẫn cần xác nhận với nhà cung cấp trước khi nhận cọc.
      </p>
      {!isFresh(checkedAt, now) && <p role="alert" className="mt-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Quá {SEATS_FRESH_DAYS} ngày chưa đọc lại được bảng, nên web không dùng tình trạng này nữa.</p>}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {seats.map((s) => <SeatBadge key={s.date} seats={s} date={formatVnDate(s.date)} />)}
      </div>
      {missing > 0 && <p className="mt-2 text-xs text-muted-foreground">{missing} ngày trong số này chưa có trong lịch khởi hành trên web.</p>}
    </section>
  )
}
