'use client'

import { useState, useTransition } from 'react'
import { Lock } from 'lucide-react'
import { marginOf, type GroupTourCost } from '@/lib/group-tour-costs/schema'
import { saveGroupTourCostAction } from '@/app/admin/tour-ghep/cost-actions'

const INPUT = 'h-9 w-full rounded-lg border border-border bg-background px-2 text-sm outline-none focus:border-primary disabled:opacity-70'
const money = (v?: number) => (v === undefined ? '—' : `${v.toLocaleString('vi-VN')}đ`)
const int = (v: string) => {
  const n = Number.parseInt(v.replace(/\D/g, ''), 10)
  return Number.isFinite(n) ? n : undefined
}

export type CostDepartureRow = { id: string; departureDate: string; priceAdult?: number }

type Draft = { adult: string; child: string; infant: string; single: string; commission: string }
const toDraft = (c?: GroupTourCost): Draft => ({
  adult: c?.costAdult === undefined ? '' : String(c.costAdult),
  child: c?.costChild === undefined ? '' : String(c.costChild),
  infant: c?.costInfant === undefined ? '' : String(c.costInfant),
  single: c?.costSingleSupplement === undefined ? '' : String(c.costSingleSupplement),
  commission: c?.commissionNote ?? '',
})

/**
 * "Giá vốn và lãi gộp" (staff only, group_tour.cost.read). One default row for
 * the whole tour plus an optional row per departure date. Never on the web.
 */
export function CostPanel({
  websiteId,
  tourId,
  costs,
  departures,
  basePrice,
  canUpdate,
}: {
  websiteId: string
  tourId: string
  costs: GroupTourCost[]
  departures: CostDepartureRow[]
  basePrice?: number
  canUpdate: boolean
}) {
  const [drafts, setDrafts] = useState<Record<string, Draft>>(() => {
    const out: Record<string, Draft> = { default: toDraft(costs.find((c) => !c.departureId)) }
    for (const d of departures) out[d.id] = toDraft(costs.find((c) => c.departureId === d.id))
    return out
  })
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, startTransition] = useTransition()
  const set = (k: string, patch: Partial<Draft>) => setDrafts((prev) => ({ ...prev, [k]: { ...prev[k], ...patch } }))

  function save(k: string) {
    const d = drafts[k]
    setMessage(null)
    startTransition(async () => {
      const result = await saveGroupTourCostAction(websiteId, tourId, {
        departureId: k === 'default' ? undefined : k,
        costAdult: int(d.adult),
        costChild: int(d.child),
        costInfant: int(d.infant),
        costSingleSupplement: int(d.single),
        commissionNote: d.commission,
      })
      setMessage(result.ok ? { ok: true, text: 'Đã lưu giá vốn.' } : { ok: false, text: result.message })
    })
  }

  const rows: { key: string; label: string; sell?: number }[] = [
    { key: 'default', label: 'Giá vốn chung (mọi ngày chưa có dòng riêng)', sell: basePrice },
    ...departures.map((d) => ({ key: d.id, label: d.departureDate.split('-').reverse().join('/'), sell: d.priceAdult })),
  ]

  return (
    <section className="space-y-3 rounded-2xl border border-dashed border-rose-300 bg-rose-50/40 p-5">
      <div className="flex items-center gap-2 text-base font-semibold">
        <Lock className="h-4 w-4 text-rose-700" /> Giá vốn và lãi gộp
        <span className="text-xs font-normal text-rose-800">chỉ Quản trị hệ thống, CEO, Kế toán thấy; không bao giờ hiện ra web</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[860px] text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr>
              <th className="py-2 pr-2">Ngày đi</th>
              <th className="pr-2">Giá bán NL</th>
              <th className="pr-2">Vốn NL</th>
              <th className="pr-2">Vốn TE</th>
              <th className="pr-2">Vốn EB</th>
              <th className="pr-2">Vốn phòng đơn</th>
              <th className="pr-2">Hoa hồng / chiết khấu NCC</th>
              <th className="pr-2">Lãi gộp / khách NL</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const d = drafts[r.key]
              const effective = r.key === 'default' ? int(d.adult) : int(d.adult) ?? int(drafts.default.adult)
              const m = marginOf(r.sell, effective)
              return (
                <tr key={r.key} className="border-t border-rose-100">
                  <td className="py-2 pr-2 font-medium">{r.label}</td>
                  <td className="pr-2 whitespace-nowrap">{money(r.sell)}</td>
                  {(['adult', 'child', 'infant', 'single'] as const).map((field) => (
                    <td key={field} className="pr-2">
                      <input
                        className={INPUT}
                        inputMode="numeric"
                        placeholder={r.key !== 'default' && field === 'adult' && drafts.default.adult ? `chung ${int(drafts.default.adult)?.toLocaleString('vi-VN')}` : ''}
                        value={d[field]}
                        disabled={!canUpdate}
                        onChange={(e) => set(r.key, { [field]: e.target.value })}
                      />
                    </td>
                  ))}
                  <td className="pr-2">
                    <input className={INPUT} value={d.commission} disabled={!canUpdate} onChange={(e) => set(r.key, { commission: e.target.value })} />
                  </td>
                  <td className={`pr-2 whitespace-nowrap font-semibold ${m && m.amount < 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                    {m ? `${money(m.amount)} (${m.percent}%)` : '—'}
                  </td>
                  <td>
                    {canUpdate && (
                      <button type="button" disabled={pending} onClick={() => save(r.key)} className="rounded-md border border-border bg-background px-3 py-1.5 text-xs font-medium disabled:opacity-50">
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
      {message && <p className={`text-sm ${message.ok ? 'text-emerald-700' : 'text-red-700'}`}>{message.text}</p>}
      <p className="text-xs text-muted-foreground">
        Ngày nào không nhập vốn riêng thì tính theo giá vốn chung. Lãi gộp = giá bán người lớn − vốn người lớn, chưa trừ hoa hồng đại lý, chi phí bán hàng.
      </p>
    </section>
  )
}
