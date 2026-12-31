'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { setSupplierAsksAction, type SeatActionResult } from '@/app/admin/nha-cung-cap/hoi-cho/actions'
import { cn } from '@/lib/utils'

/** One switch per supplier: they show no seats, so the website invites customers to ask. */
export function SupplierAskSeats({ supplierId, asks, canManage }: { supplierId: string; asks: boolean; canManage: boolean }) {
  const router = useRouter()
  const [result, setResult] = useState<SeatActionResult | null>(null)
  const [pending, start] = useTransition()
  return (
    <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          className="mt-1 size-4 shrink-0"
          checked={asks}
          disabled={!canManage || pending}
          onChange={(e) => {
            const next = e.target.checked
            start(async () => {
              setResult(await setSupplierAsksAction(supplierId, next))
              router.refresh()
            })
          }}
        />
        <span>
          <span className="font-semibold">Phải hỏi nhà cung cấp mới biết số chỗ</span>
          <span className="mt-0.5 block text-xs text-muted-foreground">
            Bật khi họ không ghi số chỗ. Ngày nào chưa biết, web ghi &quot;Liên hệ để biết chỗ&quot; và khách hỏi thì có việc trong mục Cần hỏi chỗ. Ngày nào bảng của họ có ghi chỗ thì web vẫn theo bảng.
          </span>
        </span>
      </label>
      {result && <p role="status" className={cn('mt-3 rounded-lg p-3 text-sm', result.ok ? 'bg-success/10 text-success' : 'bg-red-50 text-red-800')}>{result.message}</p>}
    </section>
  )
}
