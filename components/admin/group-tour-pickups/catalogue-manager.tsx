'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { Plus } from 'lucide-react'
import { MVButton } from '@/components/mv/mv-button'
import { savePickupAreaAction, savePickupPlaceAction, type PickupActionResult } from '@/app/admin/tour-ghep/pickup-actions'
import { PICKUP_KIND_LABELS, PICKUP_KINDS, type PickupArea, type PickupKind, type PickupPlace } from '@/lib/group-tour-pickups/schema'

const INPUT = 'h-9 w-full min-w-0 rounded-md border border-border bg-background px-2 text-sm outline-none focus:border-primary disabled:opacity-60'
const SMALL = 'rounded-md border border-border bg-background px-3 py-1.5 text-xs font-medium disabled:opacity-50'

type AreaDraft = { id: string | null; name: string; position: string; isActive: boolean }
type PlaceDraft = {
  id: string | null
  areaId: string
  kind: PickupKind
  name: string
  address: string
  mapUrl: string
  isDefault: boolean
  isActive: boolean
}

function L({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={`block min-w-0 space-y-1 ${className ?? ''}`}>
      <span className="block text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  )
}

const tourCount = (n?: number) => (n ? `${n} tour đang dùng` : 'chưa có tour dùng')

/** Danh mục khu vực và địa điểm đón dùng chung: fix an address once, every tour follows. */
export function PickupCatalogueManager({
  websiteId,
  areas,
  places,
  usage,
  canManage,
}: {
  websiteId: string
  areas: PickupArea[]
  places: PickupPlace[]
  usage: Record<string, number>
  canManage: boolean
}) {
  const router = useRouter()
  const [area, setArea] = useState<AreaDraft | null>(null)
  const [place, setPlace] = useState<PlaceDraft | null>(null)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, startTransition] = useTransition()

  const submit = (work: () => Promise<PickupActionResult>) => {
    setMessage(null)
    startTransition(async () => {
      const result = await work()
      if (!result.ok) return setMessage({ ok: false, text: result.message })
      setArea(null)
      setPlace(null)
      setMessage({ ok: true, text: 'Đã lưu danh mục.' })
      router.refresh()
    })
  }
  const saveArea = (d: AreaDraft) =>
    submit(() => savePickupAreaAction(websiteId, d.id, { name: d.name, position: Number.parseInt(d.position, 10) || 0, isActive: d.isActive }))
  const savePlace = ({ id, ...d }: PlaceDraft) => submit(() => savePickupPlaceAction(websiteId, id, d))

  const areaForm = area && (
    <div className="grid items-end gap-3 rounded-lg border border-primary/40 bg-secondary/40 p-3 sm:grid-cols-4">
      <L label="Tên khu vực" className="sm:col-span-2">
        <input className={INPUT} value={area.name} placeholder="VD: Hải Dương" onChange={(e) => setArea({ ...area, name: e.target.value })} />
      </L>
      <L label="Thứ tự">
        <input className={INPUT} inputMode="numeric" value={area.position} onChange={(e) => setArea({ ...area, position: e.target.value })} />
      </L>
      <label className="flex h-9 items-center gap-2 text-sm">
        <input type="checkbox" checked={area.isActive} onChange={(e) => setArea({ ...area, isActive: e.target.checked })} /> Đang dùng
      </label>
      <div className="flex gap-2 sm:col-span-4">
        <MVButton type="button" size="sm" disabled={pending} onClick={() => saveArea(area)}>
          Lưu khu vực
        </MVButton>
        <button type="button" className={SMALL} onClick={() => setArea(null)}>
          Hủy
        </button>
      </div>
    </div>
  )
  const placeForm = place && (
    <div className="grid gap-3 rounded-lg border border-primary/40 bg-secondary/40 p-3 sm:grid-cols-2">
      <L label="Tên địa điểm">
        <input className={INPUT} value={place.name} placeholder="VD: Nhà hát lớn Hải Phòng" onChange={(e) => setPlace({ ...place, name: e.target.value })} />
      </L>
      <L label="Hình thức đón">
        <select className={INPUT} value={place.kind} onChange={(e) => setPlace({ ...place, kind: e.target.value as PickupKind })}>
          {PICKUP_KINDS.map((k) => (
            <option key={k} value={k}>
              {PICKUP_KIND_LABELS[k]}
            </option>
          ))}
        </select>
      </L>
      <L label="Địa chỉ (hiện trên web)">
        <input className={INPUT} value={place.address} onChange={(e) => setPlace({ ...place, address: e.target.value })} />
      </L>
      <L label="Link Google Maps">
        <input className={INPUT} value={place.mapUrl} placeholder="https://maps.app.goo.gl/..." onChange={(e) => setPlace({ ...place, mapUrl: e.target.value })} />
      </L>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={place.isDefault} onChange={(e) => setPlace({ ...place, isDefault: e.target.checked })} /> Gợi ý sẵn khi chọn khu vực này
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={place.isActive} onChange={(e) => setPlace({ ...place, isActive: e.target.checked })} /> Đang dùng
      </label>
      <div className="flex gap-2 sm:col-span-2">
        <MVButton type="button" size="sm" disabled={pending} onClick={() => savePlace(place)}>
          Lưu địa điểm
        </MVButton>
        <button type="button" className={SMALL} onClick={() => setPlace(null)}>
          Hủy
        </button>
      </div>
    </div>
  )

  return (
    <div className="space-y-4">
      {message && (
        <p role="status" className={`rounded-lg px-4 py-2.5 text-sm ${message.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800'}`}>
          {message.text}
        </p>
      )}
      {canManage && !area && (
        <MVButton
          type="button"
          size="sm"
          onClick={() => {
            setPlace(null)
            setArea({ id: null, name: '', position: String((areas.at(-1)?.position ?? 0) + 10), isActive: true })
          }}
        >
          <Plus className="size-4" /> Thêm khu vực
        </MVButton>
      )}
      {area && !area.id && areaForm}
      {areas.length === 0 && <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">Chưa có khu vực nào.</p>}
      {areas.map((a) => (
        <section key={a.id} className="space-y-3 rounded-xl border border-border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold">
              {a.name}
              <span className="ml-2 text-xs font-normal text-muted-foreground">
                {tourCount(usage[a.id])}
                {a.isActive ? '' : ' · đã ẩn'}
              </span>
            </h2>
            {canManage && (
              <div className="flex gap-2">
                <button type="button" className={SMALL} onClick={() => (setPlace(null), setArea({ id: a.id, name: a.name, position: String(a.position), isActive: a.isActive }))}>
                  Sửa khu vực
                </button>
                <button
                  type="button"
                  className={SMALL}
                  onClick={() => (setArea(null), setPlace({ id: null, areaId: a.id, kind: 'FIXED', name: '', address: '', mapUrl: '', isDefault: false, isActive: true }))}
                >
                  Thêm địa điểm
                </button>
              </div>
            )}
          </div>
          {area?.id === a.id && areaForm}
          <ul className="divide-y divide-border">
            {places
              .filter((p) => p.areaId === a.id)
              .map((p) =>
                place?.id === p.id ? (
                  <li key={p.id} className="py-2">
                    {placeForm}
                  </li>
                ) : (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                    <div className={p.isActive ? '' : 'opacity-60'}>
                      <p className="font-medium">
                        {p.name}
                        {p.isDefault && <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">Gợi ý sẵn</span>}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {[PICKUP_KIND_LABELS[p.kind], p.address, tourCount(usage[p.id]), p.isActive ? null : 'đã ẩn'].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    {canManage && (
                      <button
                        type="button"
                        className={SMALL}
                        onClick={() => (setArea(null), setPlace({ ...p, address: p.address ?? '', mapUrl: p.mapUrl ?? '' }))}
                      >
                        Sửa
                      </button>
                    )}
                  </li>
                ),
              )}
          </ul>
          {place && !place.id && place.areaId === a.id && placeForm}
          {!places.some((p) => p.areaId === a.id) && !place && <p className="text-xs text-muted-foreground">Chưa có địa điểm cụ thể.</p>}
        </section>
      ))}
    </div>
  )
}
