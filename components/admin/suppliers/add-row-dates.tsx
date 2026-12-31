'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { CalendarPlus } from 'lucide-react'
import { addRowDatesAction, type SheetActionResult } from '@/app/admin/nha-cung-cap/nhac-lich/actions'
import type { AddTarget } from '@/lib/supplier-sheets/add-dates'
import { upcoming, type SheetProgram } from '@/lib/supplier-sheets/model'
import { cn } from '@/lib/utils'

const SMALL = 'inline-flex min-h-8 items-center gap-1 rounded-md border border-border px-2 text-xs hover:border-primary disabled:opacity-60'
const short = (date: string) => `${date.slice(8)}/${date.slice(5, 7)}`

/** "Thêm ngày vào tour đã có": the same programme on other dates goes into the tour we have, without the AI. */
export function AddRowDates({ supplierId, priceSheetId, program, targets, today }: { supplierId: string; priceSheetId: string; program: SheetProgram; targets: AddTarget[]; today: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [tourId, setTourId] = useState(targets.length === 1 ? targets[0].tour.id : '')
  const [result, setResult] = useState<SheetActionResult | null>(null)
  const [pending, start] = useTransition()
  const dates = upcoming(program, today)
  const target = targets.find((t) => t.tour.id === tourId)
  const add = () =>
    start(async () => {
      const r = await addRowDatesAction(supplierId, tourId, { priceSheetId, rows: [{ programKey: program.key, programTab: program.tab, seen: dates.map(({ date, price }) => ({ date, price })) }] }).catch((): SheetActionResult => ({ ok: false, message: 'Mất kết nối. Tải lại trang rồi thử lại.' }))
      setResult(r)
      if (r.ok) {
        setOpen(false)
        router.refresh()
      }
    })

  return (
    <div className="space-y-2">
      {targets.length > 0 && <button type="button" disabled={pending} onClick={() => { setOpen(!open); setResult(null) }} className={SMALL}><CalendarPlus className="size-3.5" aria-hidden /> {open ? 'Đóng' : 'Thêm ngày vào tour đã có'}</button>}
      {open && (
        <div className="space-y-3 rounded-lg border-2 border-primary/30 p-3">
          <label className="block space-y-1 text-xs">
            <span className="font-medium">Thêm vào tour nào?</span>
            <select className="h-10 w-full rounded-lg border border-border bg-background px-2 text-sm" value={tourId} onChange={(e) => setTourId(e.target.value)}>
              <option value="">Chọn tour</option>
              {targets.map(({ tour }) => <option key={tour.id} value={tour.id}>{tour.name}{tour.status === 'DRAFT' ? ' (nháp)' : ''}</option>)}
            </select>
          </label>
          {target && (
            <>
              {target.newDates.length ? (
                <ul className="space-y-0.5 text-sm tabular-nums">
                  {dates.filter((d) => target.newDates.includes(d.date)).map((d) => <li key={d.date}><b>{short(d.date)}</b>: {d.price?.toLocaleString('vi-VN')}đ</li>)}
                </ul>
              ) : <p className="text-sm">Tour đã có đủ ngày. Bấm nút dưới để tour theo thêm dòng này khi bảng đổi giá.</p>}
              <p className="text-xs text-muted-foreground">
                Giá trẻ em tính theo tỷ lệ của tour. Không gọi AI, không tốn phí.{program.transport ? ` Giờ bay của dòng này: ${program.transport}.` : ''} Lịch trình hoặc giờ bay khác tour thì đừng thêm vào đây. <Link href={`/admin/tour-ghep/${target.tour.id}`} target="_blank" className="font-medium text-primary hover:underline">Mở tour để so</Link>
              </p>
              <button type="button" disabled={pending} onClick={add} className="min-h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">
                {pending ? 'Đang thêm...' : target.newDates.length ? `Thêm ${target.newDates.length} ngày${target.tour.status === 'PUBLISHED' ? ', lên web ngay' : ' vào bản nháp'}` : 'Theo thêm dòng này'}
              </button>
            </>
          )}
        </div>
      )}
      {result && !pending && <p role="status" className={cn('rounded-lg p-3 text-sm', result.ok ? 'bg-success/10 text-success' : 'bg-red-50 text-red-800')}>{result.message}</p>}
    </div>
  )
}
