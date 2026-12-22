'use client'

import { useRouter } from 'next/navigation'
import { useMemo, useState, useTransition } from 'react'
import { Plus } from 'lucide-react'
import { saveComboDepartureAction } from '@/app/admin/combo/actions'
import { AVAILABILITY_LABELS, CARD, fullDate, INPUT, PRIMARY, SECONDARY } from '@/components/admin/scheduled-combos/labels'
import { adultBand, thousands } from '@/lib/scheduled-combos/derive'
import type { ComboDeparture, StaffCombo } from '@/lib/scheduled-combos/schema'

type Draft = Omit<ComboDeparture, 'prices' | 'seats' | 'id' | 'availability'> & { id: string | null; seats: string; prices: Record<string, string> }
const cell = (cls: string, band: string) => `${cls}.${band}`

function toDraft(d?: ComboDeparture): Draft {
  const prices: Record<string, string> = {}
  for (const [c, bands] of Object.entries(d?.prices ?? {})) for (const [b, v] of Object.entries(bands)) prices[cell(c, b)] = String(v)
  return { id: d?.id ?? null, departureDate: d?.departureDate ?? '', returnDate: d?.returnDate ?? '', outboundCode: d?.outboundCode ?? '', outboundTime: d?.outboundTime ?? '', returnCode: d?.returnCode ?? '', returnTime: d?.returnTime ?? '', isOpen: d?.isOpen ?? true, seats: d?.seats?.toString() ?? '', prices }
}

/** Upcoming dates of the combo, one month at a time; each can be edited or hidden by hand. */
export function DepartureTable({ combo, canEdit }: { combo: StaffCombo; canEdit: boolean }) {
  const router = useRouter()
  const months = useMemo(() => [...new Set(combo.departures.map((d) => d.departureDate.slice(0, 7)))], [combo.departures])
  const [month, setMonth] = useState(months[0])
  const [draft, setDraft] = useState<Draft>()
  const [error, setError] = useState<string>()
  const [pending, start] = useTransition()
  const shown = combo.departures.filter((d) => d.departureDate.startsWith(months.includes(month ?? '') ? month! : (months[0] ?? '-')))
  const band = adultBand(combo.ageBands)

  const send = (d: Draft) =>
    start(async () => {
      const prices: Record<string, Record<string, number>> = {}
      for (const c of combo.priceClasses) for (const b of combo.ageBands) {
        const raw = d.prices[cell(c.key, b.key)]?.replace(/\D/g, '')
        if (raw) (prices[c.key] ??= {})[b.key] = Number(raw)
      }
      const row = { departureDate: d.departureDate, returnDate: d.returnDate, outboundCode: d.outboundCode.toUpperCase(), outboundTime: d.outboundTime || undefined, returnCode: d.returnCode.toUpperCase(), returnTime: d.returnTime || undefined, prices, seats: d.seats === '' ? undefined : Number(d.seats) }
      const result = await saveComboDepartureAction(combo.id, d.id, row, d.isOpen)
      setError(result.ok ? undefined : result.message)
      if (result.ok) {
        setDraft(undefined)
        router.refresh()
      }
    })
  const patch = (p: Partial<Draft>) => setDraft((d) => d && { ...d, ...p })
  const field = (label: string, k: 'departureDate' | 'returnDate' | 'outboundCode' | 'outboundTime' | 'returnCode' | 'returnTime' | 'seats', type = 'text') => (
    <label className="space-y-1 text-sm font-medium">
      <span>{label}</span>
      <input type={type} className={INPUT} value={draft?.[k] ?? ''} onChange={(e) => patch({ [k]: e.target.value })} />
    </label>
  )

  return (
    <section className={CARD}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold">Lịch và giá đang có</h2>
          <p className="text-sm text-muted-foreground">Giá người lớn, nghìn đồng. Số chỗ chỉ nhân viên thấy.</p>
        </div>
        {canEdit && <button type="button" className={SECONDARY} onClick={() => setDraft(toDraft())}><Plus className="size-4" /> Thêm ngày</button>}
      </div>

      {months.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {months.map((m) => (
            <button key={m} type="button" aria-pressed={m === month} onClick={() => setMonth(m)} className={`rounded-full px-3 py-1 text-sm ${m === month ? 'bg-primary font-semibold text-primary-foreground' : 'bg-secondary'}`}>
              {m.slice(5)}/{m.slice(0, 4)}
            </button>
          ))}
        </div>
      )}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

      {draft && (
        <div className="space-y-3 rounded-lg border border-primary/40 p-4">
          <h3 className="font-semibold">{draft.id ? `Sửa ngày ${fullDate(draft.departureDate)}` : 'Thêm ngày'}</h3>
          <div className="grid gap-3 sm:grid-cols-4">
            {field('Ngày đi', 'departureDate', 'date')}
            {field('Ngày về', 'returnDate', 'date')}
            {field('Số chỗ còn', 'seats', 'number')}
            <span className="hidden sm:block" />
            {field('Chuyến đi', 'outboundCode')}
            {field('Giờ đi', 'outboundTime', 'time')}
            {field('Chuyến về', 'returnCode')}
            {field('Giờ về', 'returnTime', 'time')}
          </div>
          <div className="overflow-x-auto">
            <table className="text-sm">
              <thead><tr><th className="pr-3 text-left font-medium">Giá 1 người (đồng)</th>{combo.ageBands.map((b) => <th key={b.key} className="px-1 text-left font-medium">{b.label}</th>)}</tr></thead>
              <tbody>
                {combo.priceClasses.map((c) => (
                  <tr key={c.key}>
                    <td className="whitespace-nowrap pr-3">{c.label}</td>
                    {combo.ageBands.map((b) => (
                      <td key={b.key} className="p-1">
                        <input inputMode="numeric" aria-label={`${c.label}, ${b.label}`} className={`${INPUT} min-w-28`} placeholder="Liên hệ" value={draft.prices[cell(c.key, b.key)] ?? ''} onChange={(e) => patch({ prices: { ...draft.prices, [cell(c.key, b.key)]: e.target.value } })} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex gap-2">
            <button type="button" disabled={pending} className={PRIMARY} onClick={() => send(draft)}>{pending ? 'Đang lưu…' : 'Lưu ngày này'}</button>
            <button type="button" className={SECONDARY} onClick={() => setDraft(undefined)}>Đóng</button>
          </div>
        </div>
      )}

      {combo.departures.length === 0 ? (
        <p className="text-sm text-muted-foreground">Chưa có ngày nào. Tải file của nhà cung cấp ở trên, hoặc thêm từng ngày.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr>
                {['Đi', 'Về', 'Chuyến bay', ...combo.priceClasses.map((c) => c.label), 'Chỗ', ''].map((h, i) => <th key={i} className="px-2 py-2 font-medium">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {shown.map((d) => (
                <tr key={d.id} className={`border-t border-border ${d.isOpen ? '' : 'opacity-50'}`}>
                  <td className="whitespace-nowrap px-2 py-2">{fullDate(d.departureDate)}</td>
                  <td className="whitespace-nowrap px-2 py-2">{fullDate(d.returnDate)}</td>
                  <td className="whitespace-nowrap px-2 py-2 text-muted-foreground">{[d.outboundCode, d.outboundTime].filter(Boolean).join(' ')} · {[d.returnCode, d.returnTime].filter(Boolean).join(' ') || 'chưa có chuyến về'}</td>
                  {combo.priceClasses.map((c) => <td key={c.key} className="px-2 py-2">{band && d.prices[c.key]?.[band.key] ? thousands(d.prices[c.key][band.key]) : 'Liên hệ'}</td>)}
                  <td className="whitespace-nowrap px-2 py-2">{d.seats ?? '?'} · {AVAILABILITY_LABELS[d.availability]}</td>
                  <td className="whitespace-nowrap px-2 py-2 text-right">
                    {canEdit && (
                      <>
                        <button type="button" className="px-2 text-primary hover:underline" onClick={() => setDraft(toDraft(d))}>Sửa</button>
                        <button type="button" disabled={pending} className="px-2 text-muted-foreground hover:underline" onClick={() => send({ ...toDraft(d), isOpen: !d.isOpen })}>{d.isOpen ? 'Tạm ẩn' : 'Hiện lại'}</button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
