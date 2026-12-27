'use client'

import { useState } from 'react'
import { formatVnd } from '@/lib/group-tours/derive'
import { KIND_LABEL, PRODUCT_KINDS, type Need } from '@/lib/sales-assistant/model'

const dmy = (iso: string | null) => (iso ? iso.split('-').reverse().join('/') : '')
const NOT_SAID = 'Khách chưa nói'

function rowsOf(n: Need): [string, string][] {
  const ages = n.childAges.map((a) => (a === null ? '?' : a))
  const guests = [n.adults ? `${n.adults} người lớn` : '', ages.length ? `${ages.length} trẻ em (${ages.every((a) => a === '?') ? 'chưa rõ tuổi' : `${ages.join(', ')} tuổi`})` : ''].filter(Boolean).join(', ')
  return [
    ['Điểm đến', n.destinations.join(', ')],
    ['Loại dịch vụ', n.flightOnly ? 'Vé máy bay' : n.kinds.map((k) => KIND_LABEL[k]).join(', ')],
    ['Số khách', guests],
    ['Thời gian', n.dateFrom || n.dateTo ? [dmy(n.dateFrom), dmy(n.dateTo)].filter(Boolean).join(' – ') : ''],
    ['Số ngày', n.days ? `${n.days} ngày` : ''],
    ['Ngân sách', n.budgetPerPerson ? `${formatVnd(n.budgetPerPerson)}/người` : ''],
    ['Đi từ', n.departureCity ?? ''],
    ['Mong muốn khác', n.wishes.join('; ')],
  ]
}

export function NeedSummary({ need }: { need: Need }) {
  const rows = rowsOf(need)
  const said = rows.filter(([, v]) => v)
  const silent = rows.filter(([k, v]) => !v && k !== 'Mong muốn khác').map(([k]) => k.toLowerCase())
  return (
    <>
      <dl className="divide-y divide-border text-sm">
        {said.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 py-2">
            <dt className="shrink-0 text-muted-foreground">{k}</dt>
            <dd className="text-right font-semibold break-words text-foreground">{v}</dd>
          </div>
        ))}
      </dl>
      {silent.length > 0 && (
        <p className="mt-2 text-xs text-muted-foreground">
          {NOT_SAID}: {silent.join(', ')}.
        </p>
      )}
    </>
  )
}

const list = (v: string) => v.split(',').map((x) => x.trim()).filter(Boolean)
const num = (v: string) => (v.replace(/\D/g, '') ? Number(v.replace(/\D/g, '')) : null)

/** Staff corrects what the AI understood; the search then uses these values, not the AI's. */
export function NeedForm({ need, busy, onSubmit, onCancel }: { need: Need; busy: boolean; onSubmit: (need: Need) => void; onCancel?: () => void }) {
  const [v, setV] = useState({
    destinations: need.destinations.join(', '),
    kinds: need.kinds,
    flightOnly: need.flightOnly,
    adults: need.adults?.toString() ?? '',
    ages: need.childAges.map((a) => a ?? '?').join(', '),
    dateFrom: need.dateFrom ?? '',
    dateTo: need.dateTo ?? '',
    days: need.days?.toString() ?? '',
    budget: need.budgetPerPerson ? need.budgetPerPerson.toLocaleString('vi-VN') : '',
    city: need.departureCity ?? '',
  })
  const set = (patch: Partial<typeof v>) => setV((old) => ({ ...old, ...patch }))
  const field = 'mt-1 w-full rounded-lg border border-border bg-white px-2.5 py-2 text-sm font-normal text-foreground'
  const label = 'block text-xs font-semibold text-foreground'
  return (
    <form
      className="grid grid-cols-2 gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit({
          ...need,
          destinations: list(v.destinations),
          // The AI's neighbours belong to the place it read, not to a corrected one.
          nearby: v.destinations === need.destinations.join(', ') ? need.nearby : [],
          flightOnly: v.flightOnly,
          kinds: v.flightOnly ? [] : v.kinds,
          adults: num(v.adults),
          childAges: list(v.ages).map((a) => (/^\d{1,2}$/.test(a) ? Math.min(Number(a), 17) : null)),
          dateFrom: v.dateFrom || null,
          dateTo: v.dateTo || null,
          days: num(v.days),
          budgetPerPerson: num(v.budget),
          departureCity: v.city.trim() || null,
        })
      }}
    >
      <label className={`${label} col-span-2`}>
        Điểm đến (cách nhau bằng dấu phẩy)
        <input className={field} value={v.destinations} onChange={(e) => set({ destinations: e.target.value })} placeholder="Trung Quốc, Quảng Châu" />
      </label>
      <fieldset className="col-span-2">
        <legend className="text-xs font-semibold text-foreground">Loại dịch vụ (bỏ trống là tìm tất cả)</legend>
        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
          {PRODUCT_KINDS.map((k) => (
            <label key={k} className="inline-flex min-h-8 items-center gap-1.5 text-sm">
              <input type="checkbox" checked={v.kinds.includes(k)} onChange={(e) => set({ flightOnly: false, kinds: e.target.checked ? [...v.kinds, k] : v.kinds.filter((x) => x !== k) })} />
              {KIND_LABEL[k]}
            </label>
          ))}
          <label className="inline-flex min-h-8 items-center gap-1.5 text-sm">
            <input type="checkbox" checked={v.flightOnly} onChange={(e) => set({ flightOnly: e.target.checked, kinds: [] })} />
            Chỉ vé máy bay
          </label>
        </div>
      </fieldset>
      <label className={label}>
        Người lớn
        <input className={field} inputMode="numeric" value={v.adults} onChange={(e) => set({ adults: e.target.value })} />
      </label>
      <label className={label}>
        Tuổi từng bé (chưa biết ghi ?)
        <input className={field} value={v.ages} onChange={(e) => set({ ages: e.target.value })} placeholder="5, 1" />
      </label>
      <label className={label}>
        Đi từ ngày
        <input type="date" className={field} value={v.dateFrom} onChange={(e) => set({ dateFrom: e.target.value })} />
      </label>
      <label className={label}>
        Đến ngày
        <input type="date" className={field} value={v.dateTo} onChange={(e) => set({ dateTo: e.target.value })} />
      </label>
      <label className={label}>
        Số ngày
        <input className={field} inputMode="numeric" value={v.days} onChange={(e) => set({ days: e.target.value })} />
      </label>
      <label className={label}>
        Ngân sách một người (đồng)
        <input className={field} inputMode="numeric" value={v.budget} onChange={(e) => set({ budget: num(e.target.value)?.toLocaleString('vi-VN') ?? '' })} placeholder="15.000.000" />
      </label>
      <label className={`${label} col-span-2`}>
        Khởi hành từ
        <input className={field} value={v.city} onChange={(e) => set({ city: e.target.value })} placeholder="Hải Phòng" />
      </label>
      <div className="col-span-2 flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className="rounded-lg bg-mv-journey-blue px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
          {busy ? 'Đang tìm…' : 'Tìm lại với thông tin này'}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="rounded-lg border border-border bg-white px-4 py-2.5 text-sm font-semibold text-foreground">
            Thôi
          </button>
        )}
      </div>
    </form>
  )
}
