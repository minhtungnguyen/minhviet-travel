'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'
import { Loader2, Search, SlidersHorizontal, X } from 'lucide-react'
import { PROPERTY_TYPES, PROPERTY_TYPE_LABELS } from '@/lib/showroom/hotel-spec'
import {
  CRUISE_GROUP_FILTERS,
  MIN_PHOTOS,
  STAR_FILTERS,
  STATUS_FILTERS,
  hasActiveFilters,
  showroomAdminHref,
  type ShowroomAdminFilters,
} from '@/lib/showroom/admin-filters'

export interface FilterArea {
  slug: string
  name: string
}
export interface FilterSupplier {
  id: string
  code: string
  name: string
}

type Change = Partial<ShowroomAdminFilters>

/**
 * Search box + filters for Admin → Du thuyền & Khách sạn. Every change
 * becomes a new URL (router.push), the server page reads it and queries
 * the database, so the list, the URL and "Quay lại" always agree.
 * Desktop: one row of selects that apply at once. Phone: a "Bộ lọc" button
 * that opens a sheet; choices apply on "Áp dụng lọc".
 */
export function ShowroomAdminFilterBar({
  filters,
  areas,
  suppliers,
}: {
  filters: ShowroomAdminFilters
  areas: FilterArea[]
  /** null = this person may not see suppliers (no supplier.read): the filter is hidden. */
  suppliers: FilterSupplier[] | null
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [q, setQ] = useState(filters.q)
  const [sheetOpen, setSheetOpen] = useState(false)
  const hotel = filters.kind === 'HOTEL'

  const go = (change: Change) => startTransition(() => router.push(showroomAdminHref(filters, change)))

  // Keep the box in step when the URL changes from elsewhere (stat card, "Xóa bộ lọc").
  const [syncedQ, setSyncedQ] = useState(filters.q)
  if (filters.q !== syncedQ) {
    setSyncedQ(filters.q)
    setQ(filters.q)
  }
  // Search: wait until typing stops for 400 ms.
  useEffect(() => {
    if (q.trim() === filters.q) return
    const timer = setTimeout(() => startTransition(() => router.push(showroomAdminHref(filters, { q: q.trim() }))), 400)
    return () => clearTimeout(timer)
  }, [q, filters, router])

  const activeCount = [filters.area, filters.group, filters.type, filters.stars, filters.supplier, filters.status, filters.missingPhotos || undefined].filter(Boolean).length
  const supplierLabel = (id: string) => {
    const s = suppliers?.find((x) => x.id === id)
    return s ? `${s.code} · ${s.name}` : 'Nhà cung cấp đã chọn'
  }

  const chips: { label: string; clear: Change }[] = []
  if (filters.q) chips.push({ label: `Tìm: “${filters.q}”`, clear: { q: '' } })
  if (filters.area) chips.push({ label: `Khu vực: ${areas.find((a) => a.slug === filters.area)?.name ?? filters.area}`, clear: { area: undefined } })
  if (filters.group) chips.push({ label: `Nhóm: ${CRUISE_GROUP_FILTERS.find((g) => g.value === filters.group)?.label}`, clear: { group: undefined } })
  if (filters.type) chips.push({ label: `Loại: ${PROPERTY_TYPE_LABELS[filters.type]}`, clear: { type: undefined } })
  if (filters.stars) chips.push({ label: `Hạng sao: ${STAR_FILTERS.find((s) => s.value === filters.stars)?.label}`, clear: { stars: undefined } })
  if (filters.supplier) chips.push({ label: `NCC: ${supplierLabel(filters.supplier)}`, clear: { supplier: undefined } })
  if (filters.status) chips.push({ label: `Trạng thái: ${STATUS_FILTERS.find((s) => s.value === filters.status)?.label}`, clear: { status: undefined } })
  if (filters.missingPhotos) chips.push({ label: `Thiếu ảnh (dưới ${MIN_PHOTOS})`, clear: { missingPhotos: false } })

  const clearAll: Change = { q: '', area: undefined, group: undefined, type: undefined, stars: undefined, supplier: undefined, status: undefined, missingPhotos: false }

  const selectClass = (active: boolean) =>
    `h-10 w-full min-w-0 rounded-lg border px-2.5 text-sm ${active ? 'border-primary bg-secondary font-semibold text-secondary-foreground' : 'border-border bg-background text-foreground'}`

  return (
    <div className="space-y-2.5">
      <div className="rounded-xl border border-border bg-card p-2.5">
        <div className={`grid gap-2 ${hotel ? 'md:grid-cols-[2fr_repeat(5,minmax(0,1fr))]' : 'md:grid-cols-[2fr_repeat(3,minmax(0,1fr))]'} grid-cols-[1fr_auto]`}>
          <label className="relative block">
            <span className="sr-only">Tìm theo tên, slug hoặc khu vực</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              type="search"
              value={q}
              onChange={(event) => setQ(event.target.value)}
              placeholder="Tìm tên, slug, khu vực"
              title="Gõ không dấu cũng được"
              className="h-10 w-full rounded-lg border border-border bg-background pl-9 pr-8 text-sm"
            />
            {pending && <Loader2 className="absolute right-2.5 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" aria-label="Đang tải" />}
          </label>

          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className={`inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold md:hidden ${activeCount ? 'border-primary bg-secondary text-secondary-foreground' : 'border-border bg-background'}`}
          >
            <SlidersHorizontal className="size-4" aria-hidden /> Bộ lọc{activeCount ? ` (${activeCount})` : ''}
          </button>

          <div className="hidden md:contents">
            <AreaSelect areas={areas} value={filters.area} onChange={(area) => go({ area })} className={selectClass(Boolean(filters.area))} />
            {hotel ? (
              <>
                <select aria-label="Loại" value={filters.type ?? ''} onChange={(e) => go({ type: (e.target.value || undefined) as Change['type'] })} className={selectClass(Boolean(filters.type))}>
                  <option value="">Tất cả loại</option>
                  {PROPERTY_TYPES.map((t) => (
                    <option key={t} value={t}>{PROPERTY_TYPE_LABELS[t]}</option>
                  ))}
                </select>
                <select aria-label="Hạng sao" value={filters.stars ?? ''} onChange={(e) => go({ stars: (e.target.value || undefined) as Change['stars'] })} className={selectClass(Boolean(filters.stars))}>
                  <option value="">Tất cả hạng sao</option>
                  {STAR_FILTERS.map((s) => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
                {suppliers ? (
                  <SupplierSelect suppliers={suppliers} value={filters.supplier} onChange={(supplier) => go({ supplier })} className={selectClass(Boolean(filters.supplier))} />
                ) : (
                  <PhotoSelect value={filters.missingPhotos} onChange={(missingPhotos) => go({ missingPhotos })} className={selectClass(filters.missingPhotos)} />
                )}
              </>
            ) : (
              <select aria-label="Nhóm" value={filters.group ?? ''} onChange={(e) => go({ group: (e.target.value || undefined) as Change['group'] })} className={selectClass(Boolean(filters.group))}>
                <option value="">Biển, vịnh &amp; sông</option>
                {CRUISE_GROUP_FILTERS.map((g) => (
                  <option key={g.value} value={g.value}>{g.label}</option>
                ))}
              </select>
            )}
            <select aria-label="Trạng thái" value={filters.status ?? ''} onChange={(e) => go({ status: (e.target.value || undefined) as Change['status'] })} className={selectClass(Boolean(filters.status))}>
              <option value="">Tất cả trạng thái</option>
              {STATUS_FILTERS.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          <span className="hidden sm:inline">Đang lọc:</span>
          {chips.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() => go(chip.clear)}
              className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 font-medium text-secondary-foreground hover:bg-secondary/70"
              aria-label={`Bỏ lọc ${chip.label}`}
            >
              {chip.label} <X className="size-3" aria-hidden />
            </button>
          ))}
          {hasActiveFilters(filters) && (
            <Link href={showroomAdminHref(filters, clearAll)} className="font-medium text-primary underline underline-offset-2">
              Xóa bộ lọc
            </Link>
          )}
        </div>
      )}

      {sheetOpen && (
        <FilterSheet
          filters={filters}
          areas={areas}
          suppliers={suppliers}
          onClose={() => setSheetOpen(false)}
          onApply={(change) => {
            setSheetOpen(false)
            go(change)
          }}
          clearAll={clearAll}
        />
      )}
    </div>
  )
}

function AreaSelect({ areas, value, onChange, className }: { areas: FilterArea[]; value?: string; onChange: (v?: string) => void; className: string }) {
  return (
    <select aria-label="Khu vực" value={value ?? ''} onChange={(e) => onChange(e.target.value || undefined)} className={className}>
      <option value="">Tất cả khu vực</option>
      {areas.map((a) => (
        <option key={a.slug} value={a.slug}>{a.name}</option>
      ))}
    </select>
  )
}

function SupplierSelect({ suppliers, value, onChange, className }: { suppliers: FilterSupplier[]; value?: string; onChange: (v?: string) => void; className: string }) {
  return (
    <select aria-label="Nhà cung cấp" value={value ?? ''} onChange={(e) => onChange(e.target.value || undefined)} className={className}>
      <option value="">Tất cả nhà cung cấp</option>
      {suppliers.map((s) => (
        <option key={s.id} value={s.id}>{s.code} · {s.name}</option>
      ))}
    </select>
  )
}

function PhotoSelect({ value, onChange, className }: { value: boolean; onChange: (v: boolean) => void; className: string }) {
  return (
    <select aria-label="Ảnh" value={value ? 'thieu' : ''} onChange={(e) => onChange(e.target.value === 'thieu')} className={className}>
      <option value="">Ảnh: tất cả</option>
      <option value="thieu">Thiếu ảnh (dưới {MIN_PHOTOS})</option>
    </select>
  )
}

function Pills<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value?: T; onChange: (v?: T) => void }) {
  const pill = (active: boolean) =>
    `rounded-full border px-3 py-1.5 text-sm ${active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background text-foreground'}`
  return (
    <div className="flex flex-wrap gap-1.5">
      <button type="button" className={pill(!value)} onClick={() => onChange(undefined)}>Tất cả</button>
      {options.map((o) => (
        <button key={o.value} type="button" className={pill(value === o.value)} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** Phone: all filters in a sheet from the bottom, applied together. */
function FilterSheet({
  filters,
  areas,
  suppliers,
  onClose,
  onApply,
  clearAll,
}: {
  filters: ShowroomAdminFilters
  areas: FilterArea[]
  suppliers: FilterSupplier[] | null
  onClose: () => void
  onApply: (change: Change) => void
  clearAll: Change
}) {
  const [draft, setDraft] = useState<ShowroomAdminFilters>(filters)
  const set = (change: Change) => setDraft((d) => ({ ...d, ...change }))
  const hotel = filters.kind === 'HOTEL'
  const selectClass = 'h-10 w-full rounded-lg border border-border bg-background px-2.5 text-sm'

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Bộ lọc">
      <button type="button" aria-label="Đóng bộ lọc" className="absolute inset-0 bg-primary/40" onClick={onClose} />
      <div className="absolute inset-x-0 bottom-0 max-h-[88vh] overflow-y-auto rounded-t-2xl bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold">Bộ lọc {hotel ? 'khách sạn' : 'du thuyền'}</h2>
          <button type="button" onClick={onClose} aria-label="Đóng" className="rounded-full p-1.5 hover:bg-secondary">
            <X className="size-5" />
          </button>
        </div>
        <div className="mt-2 space-y-3.5 text-sm">
          <Field label="Khu vực">
            <AreaSelect areas={areas} value={draft.area} onChange={(area) => set({ area })} className={selectClass} />
          </Field>
          {hotel ? (
            <>
              <Field label="Loại">
                <Pills options={PROPERTY_TYPES.map((t) => ({ value: t, label: PROPERTY_TYPE_LABELS[t] }))} value={draft.type} onChange={(type) => set({ type })} />
              </Field>
              <Field label="Hạng sao">
                <Pills options={STAR_FILTERS} value={draft.stars} onChange={(stars) => set({ stars })} />
              </Field>
              {suppliers && (
                <Field label="Nhà cung cấp">
                  <SupplierSelect suppliers={suppliers} value={draft.supplier} onChange={(supplier) => set({ supplier })} className={selectClass} />
                </Field>
              )}
            </>
          ) : (
            <Field label="Nhóm">
              <Pills options={CRUISE_GROUP_FILTERS} value={draft.group} onChange={(group) => set({ group })} />
            </Field>
          )}
          <Field label="Trạng thái">
            <Pills options={STATUS_FILTERS} value={draft.status} onChange={(status) => set({ status })} />
          </Field>
          <Field label="Ảnh">
            <Pills
              options={[{ value: 'thieu' as const, label: `Thiếu ảnh (dưới ${MIN_PHOTOS})` }]}
              value={draft.missingPhotos ? 'thieu' : undefined}
              onChange={(v) => set({ missingPhotos: v === 'thieu' })}
            />
          </Field>
        </div>
        <div className="mt-5 flex gap-2">
          <button type="button" onClick={() => onApply({ ...clearAll, q: filters.q })} className="h-11 flex-1 rounded-lg border border-border font-semibold">
            Xóa lọc
          </button>
          <button
            type="button"
            onClick={() =>
              onApply({ area: draft.area, group: draft.group, type: draft.type, stars: draft.stars, supplier: draft.supplier, status: draft.status, missingPhotos: draft.missingPhotos })
            }
            className="h-11 flex-[2] rounded-lg bg-primary font-semibold text-primary-foreground"
          >
            Áp dụng lọc
          </button>
        </div>
      </div>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-medium text-muted-foreground">{label}</p>
      {children}
    </div>
  )
}
