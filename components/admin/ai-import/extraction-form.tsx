'use client'

import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { AiExtraction, AiTour } from '@/lib/ai-import/group-tours/ai-schema'
import { AiPickupFields } from '@/components/admin/ai-import/pickup-fields'
import { GROUP_TOUR_GIFT_LABELS } from '@/lib/group-tours/cms-content'
import { countMeals } from '@/lib/group-tours/meals'
import { GIFT_KINDS } from '@/modules/group-tours/schemas/group-tour.schema'

/**
 * "Sửa bản nháp" (AI Import R2, PR 2): a form instead of the JSON box. Every
 * text that reaches the website is here (to remove a supplier phone or name),
 * plus dates, prices, percentages, tip and shopping. Saving goes through the
 * same "Lưu & tính lại": the server checks everything again (quotes included),
 * so a price typed here that is not in the file is flagged like the AI's.
 * Tours already imported are shown read-only (their content is frozen).
 */

type Dep = AiTour['departures'][number]

const FIELD = 'w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm outline-none focus:border-primary disabled:bg-secondary/40'
const LABEL = 'space-y-1 text-xs font-semibold text-muted-foreground'

/** "14.490.000" / "14490000" / "" → number | null. */
export function parseMoneyInput(text: string): number | null {
  const digits = text.replace(/\D/g, '')
  return digits ? Number(digits) : null
}
const moneyText = (n: number | null | undefined) => (typeof n === 'number' ? n.toLocaleString('vi-VN') : '')
const lines = (list: string[]) => list.join('\n')
const toLines = (text: string) => text.split('\n').map((l) => l.trim()).filter(Boolean)
const nullable = (text: string) => (text.trim() ? text : null)

/** Pure update helpers (unit-tested). */
export function updateTour(extraction: AiExtraction, index: number, patch: Partial<AiTour>): AiExtraction {
  return { ...extraction, tours: extraction.tours.map((t, i) => (i === index ? { ...t, ...patch } : t)) }
}
export function updateDeparture(tour: AiTour, row: number, patch: Partial<Dep>): Partial<AiTour> {
  return { departures: tour.departures.map((d, i) => (i === row ? { ...d, ...patch } : d)) }
}
export function emptyDeparture(): Dep {
  return {
    departureDate: '',
    returnDate: null,
    yearAssumed: false,
    priceAdult: null,
    priceChild: null,
    priceChildNote: null,
    priceInfant: null,
    priceInfantNote: null,
    singleSupplement: null,
    seatsTotal: null,
    status: 'OPEN',
    note: null,
    dateQuote: '',
    priceQuote: null,
  }
}

function Text({ label, value, onChange, disabled, wide }: { label: string; value: string | null | undefined; onChange: (v: string) => void; disabled?: boolean; wide?: boolean }) {
  return (
    <label className={cn(LABEL, wide && 'md:col-span-2')}>
      <span>{label}</span>
      <input className={FIELD} value={value ?? ''} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}

function Lines({ label, value, onChange, disabled }: { label: string; value: string[]; onChange: (v: string[]) => void; disabled?: boolean }) {
  // Keep the raw text while typing (empty lines are dropped on blur only).
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <label className={LABEL}>
      <span>
        {label} <span className="font-normal">(mỗi dòng một ý)</span>
      </span>
      <textarea
        className={cn(FIELD, 'min-h-20')}
        rows={Math.min(8, Math.max(2, value.length + 1))}
        disabled={disabled}
        value={draft ?? lines(value)}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          if (draft !== null) onChange(toLines(draft))
          setDraft(null)
        }}
      />
    </label>
  )
}

function Num({ label, value, onChange, disabled }: { label: string; value: number | null | undefined; onChange: (v: number | null) => void; disabled?: boolean }) {
  return (
    <label className={LABEL}>
      <span>{label}</span>
      <input className={FIELD} inputMode="numeric" disabled={disabled} value={value ?? ''} onChange={(e) => onChange(e.target.value.trim() === '' ? null : Number(e.target.value.replace(/\D/g, '')))} />
    </label>
  )
}

function Money({ value, onChange, disabled, label }: { value: number | null | undefined; onChange: (v: number | null) => void; disabled?: boolean; label: string }) {
  return <input aria-label={label} className={cn(FIELD, 'text-right tabular-nums')} inputMode="numeric" disabled={disabled} value={moneyText(value)} onChange={(e) => onChange(parseMoneyInput(e.target.value))} />
}

const TIP_MODES: { value: string; label: string }[] = [
  { value: '', label: '— Không ghi —' },
  { value: 'INCLUDED', label: 'Đã gồm trong giá' },
  { value: 'REQUIRED', label: 'Bắt buộc, chưa gồm' },
  { value: 'SUGGESTED', label: 'Gợi ý mức tip' },
  { value: 'VOLUNTARY', label: 'Tự nguyện' },
]

export function ExtractionForm({ value, onChange, lockedIndexes = [], pickupAreas }: { value: AiExtraction; onChange: (next: AiExtraction) => void; lockedIndexes?: number[]; pickupAreas?: string[] }) {
  const [active, setActive] = useState(0)
  const index = Math.min(active, Math.max(0, value.tours.length - 1))
  const tour = value.tours[index]
  if (!tour) return <p className="text-sm text-muted-foreground">Bản nháp không có tour nào.</p>
  const locked = lockedIndexes.includes(index)
  const set = (patch: Partial<AiTour>) => onChange(updateTour(value, index, patch))
  const setSpec = (patch: Partial<NonNullable<AiTour['spec']>>) =>
    set({ spec: { hotels: [], mainMeals: null, specialtyMeals: [], shoppingStops: null, shoppingNote: null, freeSessions: null, directFlight: null, tipNote: null, ...(tour.spec ?? {}), ...patch } })

  return (
    <div className="min-w-0 space-y-4" data-testid="extraction-form">
      {value.tours.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {value.tours.map((t, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setActive(i)}
              className={cn('rounded-full border px-3 py-1 text-xs font-semibold', i === index ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background hover:border-primary')}
            >
              Tour {i + 1}
              {lockedIndexes.includes(i) ? ' (đã nhập)' : ''}
            </button>
          ))}
        </div>
      )}
      {locked && <p className="rounded-lg bg-secondary/60 p-2 text-xs">Tour này đã nhập: không sửa ở đây nữa, sửa trong trang tour.</p>}

      <fieldset disabled={locked} className="min-w-0 space-y-4">
        <div className="grid gap-3 md:grid-cols-4">
          <Text label="Tên tour" value={tour.name} onChange={(v) => set({ name: v })} wide />
          <Num label="Số ngày" value={tour.durationDays} onChange={(v) => set({ durationDays: v ?? 0 })} />
          <Num label="Số đêm" value={tour.durationNights} onChange={(v) => set({ durationNights: v ?? 0 })} />
          <Text label="Hành trình" value={tour.route} onChange={(v) => set({ route: nullable(v) })} wide />
          <label className={LABEL}>
            <span>Loại giá trong file</span>
            <select className={FIELD} value={tour.priceKind} onChange={(e) => set({ priceKind: e.target.value as AiTour['priceKind'] })}>
              <option value="RETAIL">Giá bán lẻ cho khách</option>
              <option value="PARTNER">Giá đối tác (cần cộng lời)</option>
            </select>
          </label>
          <Text label="Hãng bay / nhà xe" value={tour.carrier} onChange={(v) => set({ carrier: nullable(v) })} />
          <label className={cn(LABEL, 'md:col-span-4')}>
            <span>Tóm tắt</span>
            <textarea className={cn(FIELD, 'min-h-16')} value={tour.summary} onChange={(e) => set({ summary: e.target.value })} />
          </label>
          <Text label="Phương tiện (ghi chú)" value={tour.transportNote} onChange={(v) => set({ transportNote: nullable(v) })} wide />
          <Text label="Khách sạn (ghi chú)" value={tour.hotelNote} onChange={(v) => set({ hotelNote: nullable(v) })} wide />
          <Text label="Phụ thu phòng đơn (ghi chú)" value={tour.singleSupplementNote} onChange={(v) => set({ singleSupplementNote: nullable(v) })} wide />
          <Text label="Số khách mỗi đoàn (ghi chú)" value={tour.groupSizeNote} onChange={(v) => set({ groupSizeNote: nullable(v) })} wide />
        </div>

        <div className="space-y-2">
          <p className="text-sm font-bold">Ngày khởi hành và giá (đồng)</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-xs">
              <thead className="text-left text-muted-foreground">
                <tr>
                  <th className="py-1 pr-2">Ngày đi</th>
                  <th className="py-1 pr-2">Người lớn</th>
                  <th className="py-1 pr-2">Trẻ em</th>
                  <th className="py-1 pr-2">Em bé</th>
                  <th className="py-1 pr-2">Phòng đơn</th>
                  <th className="py-1 pr-2">Câu trích ngày</th>
                  <th className="py-1 pr-2">Câu trích giá</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {tour.departures.map((d, row) => (
                  <tr key={row} className="align-top">
                    <td className="py-1 pr-2">
                      <input type="date" aria-label="Ngày đi" className={FIELD} value={d.departureDate} onChange={(e) => set(updateDeparture(tour, row, { departureDate: e.target.value, yearAssumed: false }))} />
                    </td>
                    <td className="w-32 py-1 pr-2">
                      <Money label="Giá người lớn" value={d.priceAdult} onChange={(v) => set(updateDeparture(tour, row, { priceAdult: v }))} />
                    </td>
                    <td className="w-28 py-1 pr-2">
                      <Money label="Giá trẻ em" value={d.priceChild} onChange={(v) => set(updateDeparture(tour, row, { priceChild: v }))} />
                    </td>
                    <td className="w-28 py-1 pr-2">
                      <Money label="Giá em bé" value={d.priceInfant} onChange={(v) => set(updateDeparture(tour, row, { priceInfant: v }))} />
                    </td>
                    <td className="w-28 py-1 pr-2">
                      <Money label="Phụ thu phòng đơn" value={d.singleSupplement} onChange={(v) => set(updateDeparture(tour, row, { singleSupplement: v }))} />
                    </td>
                    <td className="py-1 pr-2">
                      <input aria-label="Câu trích ngày" className={FIELD} value={d.dateQuote} onChange={(e) => set(updateDeparture(tour, row, { dateQuote: e.target.value }))} />
                    </td>
                    <td className="py-1 pr-2">
                      <input aria-label="Câu trích giá" className={FIELD} value={d.priceQuote ?? ''} onChange={(e) => set(updateDeparture(tour, row, { priceQuote: nullable(e.target.value) }))} />
                    </td>
                    <td className="py-1">
                      <button type="button" aria-label="Xóa ngày này" className="rounded p-1.5 text-red-700 hover:bg-red-50" onClick={() => set({ departures: tour.departures.filter((_, i) => i !== row) })}>
                        <Trash2 className="size-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button type="button" className="inline-flex items-center gap-1 text-xs font-semibold text-mv-journey-blue hover:underline" onClick={() => set({ departures: [...tour.departures, emptyDeparture()] })}>
            <Plus className="size-3.5" /> Thêm ngày khởi hành
          </button>
          <p className="text-[11px] text-muted-foreground">Câu trích phải chép nguyên văn từ file (Excel: chép cả hàng, giữ dấu “|”). Máy sẽ dò lại khi bấm “Lưu &amp; tính lại”.</p>
        </div>

        <AiPickupFields value={tour.pickups ?? []} onChange={(pickups) => set({ pickups })} areaNames={pickupAreas} />

        <div className="grid gap-3 md:grid-cols-4">
          <Num label="Trẻ em = % giá người lớn" value={tour.childPercent} onChange={(v) => set({ childPercent: v })} />
          <Num label="Em bé = % giá người lớn" value={tour.infantPercent} onChange={(v) => set({ infantPercent: v })} />
          <Text label="Câu trích phần trăm" value={tour.percentQuote ?? ''} onChange={(v) => set({ percentQuote: nullable(v) })} wide />
        </div>

        <div className="grid gap-3 md:grid-cols-4">
          <label className={LABEL}>
            <span>Tiền tip</span>
            <select className={FIELD} value={tour.spec?.tipMode ?? ''} onChange={(e) => setSpec({ tipMode: (e.target.value || null) as NonNullable<AiTour['spec']>['tipMode'] })}>
              {TIP_MODES.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>
          <Num label="Tip HDV / khách / ngày" value={tour.spec?.tipGuidePerDay} onChange={(v) => setSpec({ tipGuidePerDay: v })} />
          <Num label="Tip lái xe / khách / ngày" value={tour.spec?.tipDriverPerDay} onChange={(v) => setSpec({ tipDriverPerDay: v })} />
          <Text label="Đơn vị tip (VND, USD, CNY…)" value={tour.spec?.tipCurrency ?? ''} onChange={(v) => setSpec({ tipCurrency: nullable(v.toUpperCase()) })} />
          <Text label="Ghi chú tip" value={tour.spec?.tipNote} onChange={(v) => setSpec({ tipNote: nullable(v) })} wide />
          <Text label="Mua sắm (ghi chú)" value={tour.spec?.shoppingNote} onChange={(v) => setSpec({ shoppingNote: nullable(v) })} wide />
        </div>

        <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50/60 p-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <span className="text-sm font-bold text-amber-900">Quà tặng đặc biệt và số bữa chính</span>
            <div className="w-56">
              <Num label={`Số bữa chính (máy đếm: ${countMeals(tour.itinerary)?.main ?? '—'})`} value={tour.spec?.mainMeals} onChange={(v) => setSpec({ mainMeals: v })} />
            </div>
          </div>
          {(tour.spec?.gifts ?? []).map((g, i) => {
            const gifts = tour.spec?.gifts ?? []
            const update = (patch: Partial<(typeof gifts)[number]>) => setSpec({ gifts: gifts.map((x, k) => (k === i ? { ...x, ...patch } : x)) })
            return (
              <div key={i} className="grid gap-2 rounded-md bg-white p-2 ring-1 ring-amber-200 md:grid-cols-[150px_1fr_70px_auto]">
                <select aria-label="Loại quà" className={FIELD} value={g.kind} onChange={(e) => update({ kind: e.target.value as typeof g.kind })}>
                  {GIFT_KINDS.map((k) => (
                    <option key={k} value={k}>
                      {GROUP_TOUR_GIFT_LABELS.kinds[k]}
                    </option>
                  ))}
                </select>
                <input aria-label="Tên quà" className={FIELD} value={g.title} onChange={(e) => update({ title: e.target.value })} />
                <input aria-label="Ngày" className={FIELD} inputMode="numeric" placeholder="Ngày" value={g.day ?? ''} onChange={(e) => update({ day: Number.parseInt(e.target.value, 10) || null })} />
                <button type="button" aria-label="Xóa quà" className="rounded-md px-2 text-red-700 hover:bg-red-50" onClick={() => setSpec({ gifts: gifts.filter((_, k) => k !== i) })}>
                  <Trash2 className="size-4" />
                </button>
                <input aria-label="Mô tả quà" className={cn(FIELD, 'md:col-span-2')} placeholder="Mô tả (không bắt buộc)" value={g.text ?? ''} onChange={(e) => update({ text: nullable(e.target.value) })} />
                <input aria-label="Câu trích về quà" className={cn(FIELD, 'md:col-span-2')} placeholder="Câu trích nguyên văn trong file" value={g.quote ?? ''} onChange={(e) => update({ quote: nullable(e.target.value) })} />
              </div>
            )
          })}
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-md border border-amber-400 bg-white px-3 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100"
            onClick={() => setSpec({ gifts: [...(tour.spec?.gifts ?? []), { kind: 'MEAL', title: '', text: null, day: null, quote: null }] })}
          >
            <Plus className="size-3.5" /> Thêm quà
          </button>
          <p className="text-[11px] text-muted-foreground">Chỉ giữ quà mà file nhà cung cấp có ghi. Bữa chính = trưa + tối, không tính bữa sáng, bữa trên máy bay, bữa tự túc.</p>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <Lines label="Điểm nổi bật" value={tour.highlights} onChange={(v) => set({ highlights: v })} />
          <Lines label="Giá bao gồm" value={tour.includes} onChange={(v) => set({ includes: v })} />
          <Lines label="Không bao gồm" value={tour.excludes} onChange={(v) => set({ excludes: v })} />
          <Lines label="Trẻ em" value={tour.childPolicy} onChange={(v) => set({ childPolicy: v })} />
          <Lines label="Lưu ý" value={tour.notes} onChange={(v) => set({ notes: v })} />
          <Lines label="Điều kiện hủy, đổi" value={tour.cancellationPolicy} onChange={(v) => set({ cancellationPolicy: v })} />
        </div>

        <details className="rounded-lg border border-border p-3">
          <summary className="cursor-pointer text-sm font-bold">Lịch trình {tour.itinerary.length} ngày</summary>
          <div className="mt-3 space-y-3">
            {tour.itinerary.map((day, i) => (
              <div key={i} className="grid gap-2 md:grid-cols-4">
                <Text
                  label={`Ngày ${day.day}: tiêu đề`}
                  value={day.title}
                  wide
                  onChange={(v) => set({ itinerary: tour.itinerary.map((d, j) => (j === i ? { ...d, title: v } : d)) })}
                />
                <Text label="Bữa ăn" value={day.meals} onChange={(v) => set({ itinerary: tour.itinerary.map((d, j) => (j === i ? { ...d, meals: nullable(v) } : d)) })} />
                <Text label="Nghỉ đêm" value={day.overnight} onChange={(v) => set({ itinerary: tour.itinerary.map((d, j) => (j === i ? { ...d, overnight: nullable(v) } : d)) })} />
                <label className={cn(LABEL, 'md:col-span-4')}>
                  <span>Nội dung</span>
                  <textarea className={cn(FIELD, 'min-h-16')} value={day.description} onChange={(e) => set({ itinerary: tour.itinerary.map((d, j) => (j === i ? { ...d, description: e.target.value } : d)) })} />
                </label>
              </div>
            ))}
          </div>
        </details>
      </fieldset>
    </div>
  )
}
