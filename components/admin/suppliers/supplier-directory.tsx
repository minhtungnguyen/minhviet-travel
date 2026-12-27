'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { MapPinOff, Pencil, Phone, PhoneOff, PackageOpen, Search, SlidersHorizontal, Truck, X } from 'lucide-react'
import { SUPPLIER_RELATION_LABELS, type Supplier } from '@/lib/suppliers/schema'
import { SUPPLIER_TIERS, SUPPLIER_TIER_LABELS, type SupplierCategory } from '@/lib/suppliers/groups'
import { GroupTags } from '@/components/admin/suppliers/group-tags'
import {
  EMPTY_SUPPLIER_FILTERS,
  SUPPLIER_STATUS_FILTERS,
  filterSuppliers,
  groupCounts,
  hasSupplierFilters,
  productSummary,
  supplierFiltersHref,
  supplierPhone,
  supplierStats,
  telHref,
  type SupplierFilters,
  usedAreas,
} from '@/lib/suppliers/directory'
import { cn } from '@/lib/utils'

/** Every filter off (go() merges changes, so each one is named). */
const CLEAR: SupplierFilters = { ...EMPTY_SUPPLIER_FILTERS, group: undefined, area: undefined, relation: undefined, gap: undefined }

/** How many rows to show before "Xem thêm". */
const STEP = 50

const Code = ({ children }: { children: string }) => <span className="rounded-md bg-blue-50 px-1.5 py-0.5 font-mono text-xs font-semibold text-blue-900">{children}</span>

/** Search box, group chips, stat cards and the list itself (table on a computer, cards on a phone). */
export function SupplierDirectory({
  suppliers,
  initialFilters,
  seesAllProducts,
  categories,
  areaNames,
  detailsReady,
  onEdit,
}: {
  suppliers: Supplier[]
  categories: SupplierCategory[]
  /** Name of every place some supplier is in or serves, by code. */
  areaNames: Record<string, string>
  /** false until SQL 0065: nobody can have an address yet. */
  detailsReady: boolean
  initialFilters: SupplierFilters
  seesAllProducts: boolean
  /** undefined = this person may not edit suppliers. */
  onEdit?: (supplier: Supplier) => void
}) {
  const [filters, setFilters] = useState(initialFilters)
  const [limit, setLimit] = useState(STEP)
  const [moreOpen, setMoreOpen] = useState(false)

  // Phone: the chips scroll sideways. Opening a shared link shows the chosen one.
  const chipRow = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const row = chipRow.current
    const chosen = row?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (row && chosen) row.scrollLeft = chosen.offsetLeft - row.offsetLeft - 16
  }, [])

  const go = (change: Partial<SupplierFilters>) => {
    const next = { ...filters, ...change }
    setFilters(next)
    setLimit(STEP)
    // Only the address changes: the list is already here, no reload.
    window.history.replaceState(null, '', supplierFiltersHref(next))
  }

  const stats = useMemo(() => supplierStats(suppliers), [suppliers])
  const counts = useMemo(() => groupCounts(suppliers, filters.status, categories.map((c) => c.key)), [suppliers, filters.status, categories])
  const areas = useMemo(
    () => usedAreas(suppliers).map((code) => ({ code, name: areaNames[code] ?? code })).sort((a, b) => a.name.localeCompare(b.name, 'vi')),
    [suppliers, areaNames],
  )
  const found = useMemo(() => filterSuppliers(suppliers, filters), [suppliers, filters])
  const shown = found.slice(0, limit)
  const selects = Number(Boolean(filters.area)) + Number(Boolean(filters.relation)) + Number(filters.status !== 'dung')

  const cards = [
    { key: 'all', label: 'Đang dùng', hint: 'Bấm để xem tất cả', value: stats.active, Icon: Truck, warn: false, active: !hasSupplierFilters(filters), change: CLEAR },
    { key: 'sdt', label: 'Thiếu số điện thoại', hint: 'Bấm để lọc', value: stats.noPhone, Icon: PhoneOff, warn: true, active: filters.gap === 'sdt', change: { ...CLEAR, gap: 'sdt' as const } },
    ...(detailsReady
      ? [{ key: 'dia-chi', label: 'Thiếu địa chỉ', hint: 'Bấm để lọc', value: stats.noAddress, Icon: MapPinOff, warn: true, active: filters.gap === 'dia-chi', change: { ...CLEAR, gap: 'dia-chi' as const } }]
      : []),
    ...(seesAllProducts
      ? [{ key: 'san-pham', label: 'Chưa gắn sản phẩm nào', hint: 'Bấm để lọc', value: stats.noProduct, Icon: PackageOpen, warn: true, active: filters.gap === 'san-pham', change: { ...CLEAR, gap: 'san-pham' as const } }]
      : []),
  ]

  // Only groups somebody is in: 17 buttons, most of them 0, would push the list down.
  const tiers = SUPPLIER_TIERS.map((tier) => ({
    tier,
    chips: categories.filter((c) => c.tier === tier && (counts[c.key] > 0 || filters.group === c.key)).map((c) => ({ value: c.key, label: c.name, count: counts[c.key] })),
  })).filter((t) => t.chips.length > 0)

  const selectClass = (active: boolean) =>
    cn('h-10 w-full min-w-0 rounded-lg border px-2.5 text-sm', active ? 'border-primary bg-secondary font-semibold' : 'border-border bg-background')
  const relationSelect = (
    <select aria-label="Quan hệ" value={filters.relation ?? ''} onChange={(e) => go({ relation: (e.target.value || undefined) as SupplierFilters['relation'] })} className={selectClass(Boolean(filters.relation))}>
      <option value="">Mọi quan hệ</option>
      <option value="DIRECT">{SUPPLIER_RELATION_LABELS.DIRECT}</option>
      <option value="AGENT">{SUPPLIER_RELATION_LABELS.AGENT}</option>
    </select>
  )
  const areaSelect = areas.length > 0 && (
    <select aria-label="Khu vực" value={filters.area ?? ''} onChange={(e) => go({ area: e.target.value || undefined })} className={selectClass(Boolean(filters.area))}>
      <option value="">Mọi khu vực</option>
      {filters.area && !areas.some((a) => a.code === filters.area) && <option value={filters.area}>{areaNames[filters.area] ?? filters.area}</option>}
      {areas.map((a) => (
        <option key={a.code} value={a.code}>
          {a.name}
        </option>
      ))}
    </select>
  )
  const statusSelect = (
    <select aria-label="Trạng thái" value={filters.status} onChange={(e) => go({ status: e.target.value as SupplierFilters['status'] })} className={selectClass(filters.status !== 'dung')}>
      {SUPPLIER_STATUS_FILTERS.map((s) => (
        <option key={s.value} value={s.value}>
          {s.label}
        </option>
      ))}
    </select>
  )

  if (suppliers.length === 0) {
    return (
      <p className="rounded-2xl border border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
        Chưa có nhà cung cấp nào. {onEdit ? 'Bấm "Thêm nhà cung cấp" để khai.' : ''}
      </p>
    )
  }

  return (
    <div className="space-y-3">
      <div className={cn('grid gap-2 sm:gap-3', cards.length === 3 ? 'grid-cols-3' : cards.length === 4 ? 'grid-cols-2 md:grid-cols-4' : 'grid-cols-2')}>
        {cards.map(({ key, label, hint, value, Icon, warn, active, change }) => (
          <button
            key={key}
            type="button"
            aria-pressed={active}
            onClick={() => go(change)}
            className={cn(
              'flex items-start justify-between gap-2 rounded-xl border p-2.5 text-left sm:p-3 transition-colors hover:border-primary',
              warn && value > 0 ? 'border-amber-300 bg-amber-50' : 'border-border bg-card',
              active && 'border-primary ring-1 ring-primary',
            )}
          >
            <span>
              <span className={cn('block text-2xl font-bold leading-tight', warn && value > 0 && 'text-amber-700')}>{value}</span>
              <span className="block text-xs sm:text-sm">{label}</span>
              <span className="hidden text-xs text-muted-foreground sm:block">{hint}</span>
            </span>
            <Icon className="hidden size-5 text-muted-foreground sm:block" aria-hidden />
          </button>
        ))}
      </div>

      <div className="space-y-2.5 rounded-xl border border-border bg-card p-2.5">
        <div className={cn('grid grid-cols-[1fr_auto] gap-2', areaSelect ? 'md:grid-cols-[3fr_1fr_1fr_1fr]' : 'md:grid-cols-[3fr_1fr_1fr]')}>
          <label className="relative block">
            <span className="sr-only">Tìm nhà cung cấp</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              type="search"
              value={filters.q}
              onChange={(e) => go({ q: e.target.value.slice(0, 80) })}
              placeholder="Tìm tên, ký hiệu, mã số thuế, số điện thoại, tên khách sạn, tour"
              title="Gõ không dấu cũng được"
              className="h-10 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm outline-none focus:border-primary"
            />
          </label>
          <button
            type="button"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen(!moreOpen)}
            className={cn('inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold md:hidden', selects ? 'border-primary bg-secondary' : 'border-border bg-background')}
          >
            <SlidersHorizontal className="size-4" aria-hidden /> Lọc{selects ? ` (${selects})` : ''}
          </button>
          <div className={cn('col-span-2 grid-cols-2 gap-2 md:contents', moreOpen ? 'grid' : 'hidden')}>
            {areaSelect}
            {relationSelect}
            {statusSelect}
          </div>
        </div>
        <div ref={chipRow} className="flex gap-1.5 overflow-x-auto pb-0.5 md:flex-wrap" role="group" aria-label="Nhóm dịch vụ">
          <Chip label="Tất cả" count={counts.ALL} active={!filters.group} onClick={() => go({ group: undefined })} />
          {tiers.map(({ tier, chips }) => (
            <span key={tier} className="contents">
              {tiers.length > 1 && <span className="shrink-0 self-center pl-2 text-xs font-medium text-muted-foreground">{SUPPLIER_TIER_LABELS[tier]}:</span>}
              {chips.map((c) => (
                <Chip key={c.value} label={c.label} count={c.count} active={filters.group === c.value} onClick={() => go({ group: filters.group === c.value ? undefined : c.value })} />
              ))}
            </span>
          ))}
          {(counts.NONE > 0 || filters.group === 'NONE') && (
            <Chip label="Chưa phân nhóm" count={counts.NONE} active={filters.group === 'NONE'} onClick={() => go({ group: filters.group === 'NONE' ? undefined : 'NONE' })} />
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground" aria-live="polite">
        <span>
          {found.length} nhà cung cấp
          {filters.gap === 'sdt' && ' thiếu số điện thoại'}
          {filters.gap === 'dia-chi' && ' thiếu địa chỉ'}
          {filters.gap === 'san-pham' && ' chưa gắn sản phẩm nào'}
        </span>
        {hasSupplierFilters(filters) && (
          <button type="button" onClick={() => go(CLEAR)} className="inline-flex items-center gap-1 font-medium text-primary underline underline-offset-2">
            <X className="size-3.5" aria-hidden /> Xóa bộ lọc
          </button>
        )}
      </div>

      {found.length === 0 ? (
        <p className="rounded-2xl border border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
          Không có nhà cung cấp nào khớp. Thử gõ ít chữ hơn hoặc xóa bộ lọc.
        </p>
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-2xl border border-border bg-card md:block">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2.5">Ký hiệu</th>
                  <th className="px-3 py-2.5">Nhà cung cấp</th>
                  <th className="px-3 py-2.5">Nhóm</th>
                  <th className="px-3 py-2.5">Liên hệ</th>
                  <th className="px-3 py-2.5">Sản phẩm</th>
                  {onEdit && <th className="px-3 py-2.5"><span className="sr-only">Sửa</span></th>}
                </tr>
              </thead>
              <tbody>
                {shown.map((s) => (
                  <tr key={s.id} className={cn('border-t border-border hover:bg-muted/30', s.status === 'INACTIVE' && 'opacity-60')}>
                    <td className="px-3 py-2"><Code>{s.code}</Code></td>
                    <td className="max-w-[22rem] px-3 py-2">
                      <SupplierName s={s} />
                    </td>
                    <td className="px-3 py-2"><GroupTags keys={s.serviceTypes} categories={categories} /></td>
                    <td className="px-3 py-2"><Contact s={s} /></td>
                    <td className="whitespace-nowrap px-3 py-2">
                      <Products s={s} seesAll={seesAllProducts} />
                    </td>
                    {onEdit && (
                      <td className="px-3 py-2 text-right">
                        <EditButton s={s} onEdit={onEdit} />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="space-y-2 md:hidden">
            {shown.map((s) => (
              <li key={s.id} className={cn('rounded-xl border border-border bg-card p-3 text-sm', s.status === 'INACTIVE' && 'opacity-60')}>
                <div className="flex items-start gap-2">
                  <Code>{s.code}</Code>
                  <div className="min-w-0 flex-1"><SupplierName s={s} /></div>
                  {onEdit && <EditButton s={s} onEdit={onEdit} />}
                </div>
                <div className="mt-2"><GroupTags keys={s.serviceTypes} categories={categories} /></div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <Contact s={s} />
                  <Products s={s} seesAll={seesAllProducts} />
                </div>
              </li>
            ))}
          </ul>

          {found.length > limit && (
            <button type="button" onClick={() => setLimit(limit + STEP)} className="h-10 w-full rounded-lg border border-border bg-card text-sm font-semibold">
              Xem thêm {Math.min(STEP, found.length - limit)} nhà cung cấp
            </button>
          )}
        </>
      )}
    </div>
  )
}

function Chip({ label, count, active, onClick }: { label: string; count: number; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn('shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-sm', active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background hover:border-primary')}
    >
      {label} <b className="font-semibold">{count}</b>
    </button>
  )
}

function SupplierName({ s }: { s: Supplier }) {
  return (
    <>
      <Link href={`/admin/nha-cung-cap/${s.id}`} className="line-clamp-2 font-semibold hover:underline">
        {s.shortName || s.fullName}
      </Link>
      {s.shortName && s.fullName !== s.shortName && (
        <span className="line-clamp-1 text-xs text-muted-foreground" title={s.fullName}>
          {s.fullName}
        </span>
      )}
      {s.provinceName && <span className="block text-xs text-muted-foreground">{s.provinceName}</span>}
      {s.status === 'INACTIVE' && <span className="text-xs font-semibold">Ngừng dùng</span>}
    </>
  )
}

function Contact({ s }: { s: Supplier }) {
  const phone = supplierPhone(s)
  const href = phone ? telHref(phone) : null
  return (
    <span className="block">
      {phone ? (
        href ? (
          <a href={href} className="inline-flex items-center gap-1 font-medium text-primary hover:underline">
            <Phone className="size-3.5" aria-hidden /> {phone}
          </a>
        ) : (
          phone
        )
      ) : (
        <span className="text-xs font-semibold text-amber-700">Thiếu số</span>
      )}
      {(s.contactName || (s.contacts?.length ?? 0) > 1) && (
        <span className="block text-xs text-muted-foreground">
          {[s.contactName, (s.contacts?.length ?? 0) > 1 && `thêm ${s.contacts!.length - 1} đầu mối`].filter(Boolean).join(', ')}
        </span>
      )}
    </span>
  )
}

function Products({ s, seesAll }: { s: Supplier; seesAll: boolean }) {
  const summary = productSummary(s)
  if (summary) return <span title={(s.productNames ?? []).slice(0, 12).join('\n')}>{summary}</span>
  return <span className="text-xs text-muted-foreground">{seesAll ? 'Chưa gắn' : '—'}</span>
}

function EditButton({ s, onEdit }: { s: Supplier; onEdit: (s: Supplier) => void }) {
  return (
    <button type="button" onClick={() => onEdit(s)} aria-label={`Sửa ${s.code}`} className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs hover:border-primary">
      <Pencil className="size-3.5" aria-hidden /> Sửa
    </button>
  )
}
