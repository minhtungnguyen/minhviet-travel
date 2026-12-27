'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { AlertTriangle, ArrowDown, ArrowUp, MapPin, Plus, Trash2 } from 'lucide-react'
import { MVButton } from '@/components/mv/mv-button'
import { loadPickupsAction, savePickupPlaceAction, savePickupsAction } from '@/app/admin/tour-ghep/pickup-actions'
import {
  CONTACT_TEXT,
  PICKUP_ADJUST_LABELS,
  PICKUP_ADJUST_TYPES,
  PICKUP_KIND_LABELS,
  PICKUP_KINDS,
  PICKUP_TIME_LABELS,
  PICKUP_TIME_MODES,
  pickupGaps,
  type PickupAdjustType,
  type PickupArea,
  type PickupKind,
  type PickupPlace,
  type PickupTimeMode,
  type TourPickup,
} from '@/lib/group-tour-pickups/schema'
import { pickupPriceWarnings, type PriceSource } from '@/lib/group-tour-pickups/price-check'

const INPUT = 'h-9 w-full min-w-0 rounded-md border border-border bg-background px-2 text-sm outline-none focus:border-primary disabled:opacity-60'
const NEW_PLACE = '__new__'

export type PickupRow = {
  key: string
  id?: string
  routeLabel: string
  areaId: string
  placeId: string
  newPlaceName: string
  newPlaceAddress: string
  kind: PickupKind
  timeMode: PickupTimeMode
  time: string
  timeTo: string
  dayOffset: -1 | 0
  adjustType: PickupAdjustType
  adjustUnit: 'PER_GUEST' | 'PER_GROUP'
  amountAdult: string
  amountChild: string
  amountInfant: string
  dropoffNote: string
  note: string
}

let counter = 0
const newKey = () => `pickup-${++counter}`
const money = (v?: number) => (v === undefined ? '' : v.toLocaleString('vi-VN'))
const int = (v: string) => {
  const digits = v.replace(/\D/g, '')
  return digits ? Number(digits) : undefined
}
const opt = (v: string) => v.trim() || undefined

const toRow = (p: TourPickup, keepId = true): PickupRow => ({
  key: keepId ? p.id : newKey(),
  id: keepId ? p.id : undefined,
  routeLabel: p.routeLabel ?? '',
  areaId: p.areaId,
  placeId: p.placeId ?? '',
  newPlaceName: '',
  newPlaceAddress: '',
  kind: p.kind,
  timeMode: p.timeMode,
  time: p.time ?? '',
  timeTo: p.timeTo ?? '',
  dayOffset: p.dayOffset,
  adjustType: p.adjustType,
  adjustUnit: p.adjustUnit,
  amountAdult: money(p.amountAdult),
  amountChild: money(p.amountChild),
  amountInfant: money(p.amountInfant),
  dropoffNote: p.dropoffNote ?? '',
  note: p.note ?? '',
})

const isTimed = (r: PickupRow) => r.timeMode === 'EXACT' || r.timeMode === 'APPROX'

const toInput = (r: PickupRow) => ({
  id: r.id,
  routeLabel: opt(r.routeLabel),
  areaId: r.areaId,
  placeId: r.placeId && r.placeId !== NEW_PLACE ? r.placeId : undefined,
  kind: r.kind,
  timeMode: r.timeMode,
  time: isTimed(r) ? opt(r.time) : undefined,
  timeTo: isTimed(r) ? opt(r.timeTo) : undefined,
  dayOffset: r.dayOffset,
  adjustType: r.adjustType,
  adjustUnit: r.adjustUnit,
  amountAdult: int(r.amountAdult),
  amountChild: int(r.amountChild),
  amountInfant: int(r.amountInfant),
  dropoffNote: opt(r.dropoffNote),
  note: opt(r.note),
})

function L({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={`block min-w-0 space-y-1 ${className ?? ''}`}>
      <span className="block text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  )
}

/**
 * "Điểm đón khách" of one tour (owner 27/12/2026). Saved on its own, like the
 * group and giá vốn panels: a blank never blocks saving, the website then
 * says "Liên hệ Minh Việt Travel".
 */
export function PickupPanel({
  websiteId,
  tourId,
  pickups,
  areas,
  places: initialPlaces,
  otherTours,
  prices = [],
  readOnly,
}: {
  websiteId: string
  tourId: string
  pickups: TourPickup[]
  areas: PickupArea[]
  places: PickupPlace[]
  otherTours: { id: string; name: string }[]
  /** Saved prices of the tour with their notes, to compare the differences with. */
  prices?: PriceSource[]
  readOnly: boolean
}) {
  const router = useRouter()
  const [rows, setRows] = useState<PickupRow[]>(() => pickups.map((p) => toRow(p)))
  const [places, setPlaces] = useState(initialPlaces)
  const [heads, setHeads] = useState(() => pickups.some((p) => p.routeLabel))
  const [copyFrom, setCopyFrom] = useState('')
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [dirty, setDirty] = useState(false)
  const [pending, startTransition] = useTransition()

  const change = (next: PickupRow[]) => {
    setRows(next)
    setDirty(true)
    setMessage(null)
  }
  const set = (key: string, patch: Partial<PickupRow>) => change(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)))
  const move = (index: number, by: -1 | 1) => {
    const next = [...rows]
    ;[next[index], next[index + by]] = [next[index + by], next[index]]
    change(next)
  }
  const usablePlaces = (areaId: string, current: string) => places.filter((p) => p.areaId === areaId && (p.isActive || p.id === current))

  /** Choosing an area also picks its usual place (vd Viện Y học biển ở Hải Phòng). */
  const areaPatch = (areaId: string): Partial<PickupRow> => {
    const usual = places.find((p) => p.areaId === areaId && p.isDefault && p.isActive)
    return { areaId, placeId: usual?.id ?? '', ...(usual ? { kind: usual.kind } : {}) }
  }
  const placePatch = (placeId: string): Partial<PickupRow> => {
    const place = places.find((p) => p.id === placeId)
    return { placeId, ...(place ? { kind: place.kind } : {}) }
  }

  function add() {
    const area = areas.find((a) => a.isActive && !rows.some((r) => r.areaId === a.id)) ?? areas.find((a) => a.isActive)
    if (!area) return setMessage({ ok: false, text: 'Danh mục chưa có khu vực nào. Thêm khu vực ở trang Danh mục điểm đón trước.' })
    change([
      ...rows,
      {
        key: newKey(),
        routeLabel: '',
        areaId: '',
        placeId: '',
        newPlaceName: '',
        newPlaceAddress: '',
        kind: 'FIXED',
        timeMode: 'CONTACT',
        time: '',
        timeTo: '',
        dayOffset: 0,
        adjustType: rows.length === 0 ? 'NONE' : 'CONTACT',
        adjustUnit: 'PER_GUEST',
        amountAdult: '',
        amountChild: '',
        amountInfant: '',
        dropoffNote: '',
        note: '',
        ...areaPatch(area.id),
      },
    ])
  }

  function copy() {
    if (!copyFrom) return
    startTransition(async () => {
      const result = await loadPickupsAction(copyFrom)
      if (!result.ok) return setMessage({ ok: false, text: result.message })
      if (!result.pickups.length) return setMessage({ ok: false, text: 'Tour này chưa có điểm đón nào để chép.' })
      if (result.pickups.some((p) => p.routeLabel)) setHeads(true)
      change([...rows, ...result.pickups.map((p) => toRow(p, false))])
      setMessage({ ok: true, text: `Đã chép ${result.pickups.length} điểm đón. Kiểm tra giờ và giá rồi bấm Lưu điểm đón.` })
    })
  }

  function save() {
    setMessage(null)
    startTransition(async () => {
      // New places first, so the rows can point at them.
      let current = rows
      for (const row of rows) {
        if (row.placeId !== NEW_PLACE) continue
        const input = { areaId: row.areaId, kind: row.kind, name: row.newPlaceName.trim(), address: opt(row.newPlaceAddress), isDefault: false, isActive: true }
        const result = await savePickupPlaceAction(websiteId, null, input)
        if (!result.ok || !result.id) {
          setRows(current)
          return setMessage({ ok: false, text: result.ok ? 'Chưa thêm được địa điểm mới.' : result.message })
        }
        const id = result.id
        setPlaces((list) => [...list, { ...input, id }])
        current = current.map((r) => (r.key === row.key ? { ...r, placeId: id, newPlaceName: '', newPlaceAddress: '' } : r))
      }
      setRows(current)
      const result = await savePickupsAction(tourId, current.map((r) => toInput(heads ? r : { ...r, routeLabel: '' })))
      if (!result.ok) return setMessage({ ok: false, text: result.message })
      // The new rows get their ids from the server, so a second save updates them.
      const stored = await loadPickupsAction(tourId)
      if (stored.ok) setRows(stored.pickups.map((p) => toRow(p)))
      setDirty(false)
      setMessage({ ok: true, text: 'Đã lưu điểm đón.' })
      router.refresh()
    })
  }

  const gapCount = rows.filter((r) => pickupGaps({ ...r, placeId: r.placeId || undefined }).length).length
  const warnings = pickupPriceWarnings(
    rows.map((r) => ({ area: areas.find((a) => a.id === r.areaId)?.name ?? '', adjustType: r.adjustType, adjustUnit: r.adjustUnit, amountAdult: int(r.amountAdult) })),
    prices,
  )
  const locked = readOnly || pending

  return (
    <section id="diem-don" className="max-w-5xl scroll-mt-24 space-y-4 rounded-xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl">
          <h2 className="flex items-center gap-2 font-display text-base font-semibold">
            <MapPin className="size-4 text-primary" /> Điểm đón khách
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Xếp theo thứ tự xe chạy. Điểm đầu tiên là điểm đón chuẩn của giá tour. Ô nào chưa rõ thì để trống hoặc chọn &quot;Chưa rõ&quot;, web sẽ ghi
            &quot;{CONTACT_TEXT}&quot;; bổ sung lúc nào cũng được.
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${rows.length && !gapCount ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'}`}
        >
          {rows.length === 0 ? 'Chưa có điểm đón' : `${rows.length} điểm đón${gapCount ? `, ${gapCount} điểm còn thiếu thông tin` : ', đủ thông tin'}`}
        </span>
      </div>

      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          className="mt-1"
          checked={heads}
          disabled={locked}
          onChange={(e) => {
            setHeads(e.target.checked)
            setDirty(true)
          }}
        />
        <span>
          Tour có nhiều đầu khởi hành, mỗi đầu một xe riêng
          <span className="block text-xs text-muted-foreground">Ví dụ Bái Đính: xe từ Hải Phòng và xe từ Hà Nội cùng đi thẳng Ninh Bình, mỗi xe một giá.</span>
        </span>
      </label>

      {rows.map((r, index) => {
        const gaps = pickupGaps({ ...r, placeId: r.placeId || undefined })
        const timed = isTimed(r)
        const priced = r.adjustType === 'SURCHARGE' || r.adjustType === 'DISCOUNT'
        const perGroup = r.adjustUnit === 'PER_GROUP'
        return (
          <div key={r.key} className={`space-y-3 rounded-xl border p-3 ${gaps.length ? 'border-amber-300 bg-amber-50/50' : 'border-border'}`}>
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold">Điểm đón {index + 1}</p>
              {!readOnly && (
                <div className="flex items-center gap-1">
                  <button type="button" aria-label={`Chuyển điểm đón ${index + 1} lên`} disabled={pending || index === 0} onClick={() => move(index, -1)} className="rounded p-1.5 text-muted-foreground hover:text-foreground disabled:opacity-30">
                    <ArrowUp className="size-4" />
                  </button>
                  <button type="button" aria-label={`Chuyển điểm đón ${index + 1} xuống`} disabled={pending || index === rows.length - 1} onClick={() => move(index, 1)} className="rounded p-1.5 text-muted-foreground hover:text-foreground disabled:opacity-30">
                    <ArrowDown className="size-4" />
                  </button>
                  <button type="button" aria-label={`Xóa điểm đón ${index + 1}`} disabled={pending} onClick={() => change(rows.filter((x) => x.key !== r.key))} className="rounded p-1.5 text-muted-foreground hover:text-destructive">
                    <Trash2 className="size-4" />
                  </button>
                </div>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12">
              {heads && (
                <L label="Đầu khởi hành" className="sm:col-span-2 lg:col-span-12">
                  <input className={INPUT} value={r.routeLabel} disabled={locked} placeholder="VD: Xe từ Hải Phòng" onChange={(e) => set(r.key, { routeLabel: e.target.value })} />
                </L>
              )}
              <L label="Khu vực đón" className="lg:col-span-3">
                <select className={INPUT} value={r.areaId} disabled={locked} onChange={(e) => set(r.key, areaPatch(e.target.value))}>
                  {areas
                    .filter((a) => a.isActive || a.id === r.areaId)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                </select>
              </L>
              <L label="Địa điểm đón" className="lg:col-span-5">
                <select className={INPUT} value={r.placeId} disabled={locked} onChange={(e) => set(r.key, placePatch(e.target.value))}>
                  <option value="">Chưa rõ</option>
                  {usablePlaces(r.areaId, r.placeId).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                      {p.address ? ` (${p.address})` : ''}
                    </option>
                  ))}
                  <option value={NEW_PLACE}>+ Thêm địa điểm mới...</option>
                </select>
              </L>
              <L label="Hình thức đón" className="lg:col-span-4">
                <select className={INPUT} value={r.kind} disabled={locked} onChange={(e) => set(r.key, { kind: e.target.value as PickupKind })}>
                  {PICKUP_KINDS.map((k) => (
                    <option key={k} value={k}>
                      {PICKUP_KIND_LABELS[k]}
                    </option>
                  ))}
                </select>
              </L>
              {r.placeId === NEW_PLACE && (
                <>
                  <L label="Tên địa điểm mới" className="lg:col-span-6">
                    <input className={INPUT} value={r.newPlaceName} disabled={locked} placeholder="VD: Ngã tư Gia Lộc" onChange={(e) => set(r.key, { newPlaceName: e.target.value })} />
                  </L>
                  <L label="Địa chỉ (không bắt buộc)" className="lg:col-span-6">
                    <input className={INPUT} value={r.newPlaceAddress} disabled={locked} onChange={(e) => set(r.key, { newPlaceAddress: e.target.value })} />
                  </L>
                </>
              )}
              <L label="Kiểu giờ đón" className="lg:col-span-3">
                <select className={INPUT} value={r.timeMode} disabled={locked} onChange={(e) => set(r.key, { timeMode: e.target.value as PickupTimeMode })}>
                  {PICKUP_TIME_MODES.map((m) => (
                    <option key={m} value={m}>
                      {PICKUP_TIME_LABELS[m]}
                    </option>
                  ))}
                </select>
              </L>
              <L label="Giờ đón" className="lg:col-span-2">
                <input inputMode="numeric" maxLength={5} className={INPUT} value={timed ? r.time : ''} disabled={locked || !timed} placeholder={timed ? 'VD 05:30' : ''} onChange={(e) => set(r.key, { time: e.target.value })} />
              </L>
              <L label="Đến (nếu có)" className="lg:col-span-2">
                <input inputMode="numeric" maxLength={5} className={INPUT} value={timed ? r.timeTo : ''} disabled={locked || !timed} placeholder={timed ? 'VD 06:30' : ''} onChange={(e) => set(r.key, { timeTo: e.target.value })} />
              </L>
              <L label="Ngày đón" className="lg:col-span-5">
                <select className={INPUT} value={r.dayOffset} disabled={locked} onChange={(e) => set(r.key, { dayOffset: e.target.value === '-1' ? -1 : 0 })}>
                  <option value={0}>Ngày 1 của chương trình</option>
                  <option value={-1}>Đêm trước ngày 1</option>
                </select>
              </L>
              <L label="Giá so với giá tour" className="lg:col-span-3">
                <select className={INPUT} value={r.adjustType} disabled={locked} onChange={(e) => set(r.key, { adjustType: e.target.value as PickupAdjustType })}>
                  {PICKUP_ADJUST_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {PICKUP_ADJUST_LABELS[t]}
                    </option>
                  ))}
                </select>
              </L>
              {priced && (
                <>
                  <L label="Tính theo" className="lg:col-span-3">
                    <select className={INPUT} value={r.adjustUnit} disabled={locked} onChange={(e) => set(r.key, { adjustUnit: e.target.value as PickupRow['adjustUnit'] })}>
                      <option value="PER_GUEST">Mỗi khách</option>
                      <option value="PER_GROUP">Mỗi nhóm khách</option>
                    </select>
                  </L>
                  <L label={perGroup ? 'Số tiền cả nhóm (đ)' : 'Người lớn (đ)'} className="lg:col-span-2">
                    <input inputMode="numeric" className={INPUT} value={r.amountAdult} disabled={locked} onChange={(e) => set(r.key, { amountAdult: e.target.value })} />
                  </L>
                  {!perGroup && (
                    <>
                      <L label="Trẻ em (đ)" className="lg:col-span-2">
                        <input inputMode="numeric" className={INPUT} value={r.amountChild} disabled={locked} placeholder="như người lớn" onChange={(e) => set(r.key, { amountChild: e.target.value })} />
                      </L>
                      <L label="Em bé (đ)" className="lg:col-span-2">
                        <input inputMode="numeric" className={INPUT} value={r.amountInfant} disabled={locked} placeholder="0" onChange={(e) => set(r.key, { amountInfant: e.target.value })} />
                      </L>
                    </>
                  )}
                </>
              )}
              <L label="Ghi chú hiện trên web" className={priced ? 'lg:col-span-6' : 'lg:col-span-5'}>
                <input className={INPUT} maxLength={300} value={r.note} disabled={locked} placeholder="VD: Khách tự túc ăn sáng" onChange={(e) => set(r.key, { note: e.target.value })} />
              </L>
              <L label="Trả khách" className={priced ? 'lg:col-span-6' : 'lg:col-span-4'}>
                <input className={INPUT} maxLength={300} value={r.dropoffNote} disabled={locked} placeholder="Để trống: về đúng điểm đã đón" onChange={(e) => set(r.key, { dropoffNote: e.target.value })} />
              </L>
            </div>
            {gaps.length > 0 && (
              <p className="text-xs text-amber-900">
                Chưa có {gaps.join(', ')}. Web sẽ ghi &quot;{CONTACT_TEXT}&quot;.
              </p>
            )}
          </div>
        )
      })}

      {!readOnly && (
        <div className="flex flex-wrap items-center gap-3">
          <MVButton type="button" variant="outline" size="sm" onClick={add} disabled={pending}>
            <Plus className="size-4" /> Thêm điểm đón
          </MVButton>
          {otherTours.length > 0 && (
            <span className="flex min-w-0 max-w-full items-center gap-2">
              <select aria-label="Chép điểm đón từ tour khác" className={`${INPUT} max-w-72`} value={copyFrom} disabled={pending} onChange={(e) => setCopyFrom(e.target.value)}>
                <option value="">Chép từ tour khác...</option>
                {otherTours.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <MVButton type="button" variant="outline" size="sm" onClick={copy} disabled={pending || !copyFrom}>
                Chép
              </MVButton>
            </span>
          )}
          <Link href="/admin/tour-ghep/diem-don" className="text-sm text-primary hover:underline">
            Danh mục điểm đón
          </Link>
        </div>
      )}
      {warnings.length > 0 && (
        <div role="alert" className="space-y-1 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900" data-testid="pickup-price-warnings">
          <p className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="size-4 shrink-0" /> Giá theo điểm đón chưa khớp giá tour
          </p>
          <ul className="list-disc space-y-1 pl-5">
            {warnings.slice(0, 5).map((w) => (
              <li key={w.message}>{w.message}.</li>
            ))}
            {warnings.length > 5 && <li>Và {warnings.length - 5} chỗ tương tự.</li>}
          </ul>
        </div>
      )}
      {!readOnly && (
        <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
          <MVButton type="button" onClick={save} disabled={pending || !dirty}>
            {pending ? 'Đang xử lý...' : 'Lưu điểm đón'}
          </MVButton>
          <span className="text-xs text-muted-foreground">Khung này lưu riêng, không cần bấm Lưu tour.</span>
        </div>
      )}
      {message && (
        <p role="status" className={`text-sm ${message.ok ? 'text-emerald-700' : 'text-red-700'}`}>
          {message.text}
        </p>
      )}
    </section>
  )
}
