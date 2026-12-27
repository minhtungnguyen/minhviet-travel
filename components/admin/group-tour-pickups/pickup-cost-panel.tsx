'use client'

import { useState, useTransition } from 'react'
import { Lock } from 'lucide-react'
import { savePickupCostAction } from '@/app/admin/tour-ghep/pickup-actions'
import type { PickupCost } from '@/lib/group-tour-pickups/schema'

const INPUT = 'h-9 w-full rounded-lg border border-border bg-background px-2 text-sm outline-none focus:border-primary disabled:opacity-70'

type Draft = { sign: 'less' | 'more'; adult: string; child: string; note: string }
const abs = (v?: number) => (v === undefined ? '' : Math.abs(v).toLocaleString('vi-VN'))
const toDraft = (c?: PickupCost): Draft => ({
  sign: (c?.deltaAdult ?? c?.deltaChild ?? -1) > 0 ? 'more' : 'less',
  adult: abs(c?.deltaAdult),
  child: abs(c?.deltaChild),
  note: c?.note ?? '',
})
const signed = (v: string, sign: Draft['sign']) => {
  const digits = v.replace(/\D/g, '')
  if (!digits) return undefined
  const n = Number(digits)
  return sign === 'less' && n !== 0 ? -n : n
}

/** Chênh lệch giá vốn theo điểm đón (staff only, group_tour.cost.*). Never on the web. */
export function PickupCostPanel({
  tourId,
  points,
  costs,
  canUpdate,
}: {
  tourId: string
  points: { id: string; label: string; price: string }[]
  costs: PickupCost[]
  canUpdate: boolean
}) {
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, startTransition] = useTransition()
  const draftOf = (id: string) => drafts[id] ?? toDraft(costs.find((c) => c.pickupId === id))
  const set = (id: string, patch: Partial<Draft>) => setDrafts((prev) => ({ ...prev, [id]: { ...draftOf(id), ...patch } }))

  function save(id: string) {
    const d = draftOf(id)
    setMessage(null)
    startTransition(async () => {
      const result = await savePickupCostAction(tourId, {
        pickupId: id,
        deltaAdult: signed(d.adult, d.sign),
        deltaChild: signed(d.child, d.sign),
        note: d.note,
      })
      setMessage(result.ok ? { ok: true, text: 'Đã lưu giá vốn theo điểm đón.' } : { ok: false, text: result.message })
    })
  }

  return (
    <section className="space-y-3 rounded-2xl border border-dashed border-rose-300 bg-rose-50/40 p-5">
      <div className="flex flex-wrap items-center gap-2 text-base font-semibold">
        <Lock className="h-4 w-4 text-rose-700" /> Giá vốn theo điểm đón
        <span className="text-xs font-normal text-rose-800">chỉ Quản trị hệ thống, CEO, Kế toán thấy; không bao giờ hiện ra web</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr>
              <th className="min-w-40 py-2 pr-2">Điểm đón</th>
              <th className="pr-2">Khách trả</th>
              <th className="min-w-44 pr-2">Nhà cung cấp</th>
              <th className="pr-2">Người lớn (đ)</th>
              <th className="pr-2">Trẻ em (đ)</th>
              <th className="pr-2">Ghi chú nội bộ</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {points.map((p) => {
              const d = draftOf(p.id)
              return (
                <tr key={p.id} className="border-t border-rose-100">
                  <td className="py-2 pr-2 font-medium">{p.label}</td>
                  <td className="whitespace-nowrap pr-2">{p.price}</td>
                  <td className="pr-2">
                    <select aria-label={`Nhà cung cấp giảm hay thu thêm, ${p.label}`} className={INPUT} value={d.sign} disabled={!canUpdate} onChange={(e) => set(p.id, { sign: e.target.value as Draft['sign'] })}>
                      <option value="less">Giảm cho mình</option>
                      <option value="more">Thu thêm</option>
                    </select>
                  </td>
                  <td className="pr-2">
                    <input aria-label={`Giá vốn người lớn, ${p.label}`} className={INPUT} inputMode="numeric" value={d.adult} disabled={!canUpdate} onChange={(e) => set(p.id, { adult: e.target.value })} />
                  </td>
                  <td className="pr-2">
                    <input aria-label={`Giá vốn trẻ em, ${p.label}`} className={INPUT} inputMode="numeric" value={d.child} disabled={!canUpdate} onChange={(e) => set(p.id, { child: e.target.value })} />
                  </td>
                  <td className="pr-2">
                    <input aria-label={`Ghi chú giá vốn, ${p.label}`} className={INPUT} maxLength={500} value={d.note} disabled={!canUpdate} onChange={(e) => set(p.id, { note: e.target.value })} />
                  </td>
                  <td>
                    {canUpdate && (
                      <button type="button" disabled={pending} onClick={() => save(p.id)} className="rounded-md border border-border bg-background px-3 py-1.5 text-xs font-medium disabled:opacity-50">
                        Lưu
                      </button>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {message && <p role="status" className={`text-sm ${message.ok ? 'text-emerald-700' : 'text-red-700'}`}>{message.text}</p>}
      <p className="text-xs text-muted-foreground">Số tiền chênh so với giá vốn chung của tour. Để trống nếu nhà cung cấp chưa báo.</p>
    </section>
  )
}
