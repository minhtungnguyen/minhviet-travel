'use client'

import { useMemo } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Pencil, Phone, PhoneOff, PackageOpen, Truck } from 'lucide-react'
import { SUPPLIER_RELATION_LABELS, SUPPLIER_SERVICE_LABELS, SUPPLIER_SERVICE_TYPES, type Supplier, type SupplierServiceType } from '@/lib/suppliers/schema'
import {
  SUPPLIER_LIST_PATH,
  filterSuppliers,
  groupCounts,
  hasSupplierFilters,
  parseSupplierFilters,
  productSummary,
  supplierPhone,
  supplierQuery,
  supplierStats,
  telHref,
} from '@/lib/suppliers/directory'
import { ListPager } from '@/components/admin/list/list-pager'
import { ListStats } from '@/components/admin/list/list-stats'
import { ListToolbar, type ListSelect } from '@/components/admin/list/list-toolbar'
import { listHref, pageOf, type ListNavigate } from '@/lib/admin-list/core'
import { cn } from '@/lib/utils'

/** The whole list is already in the browser: only the address changes, and useSearchParams follows it. */
const navigate: ListNavigate = (href, replace) => window.history[replace ? 'replaceState' : 'pushState'](null, '', href)

const GROUP_TONES: Record<SupplierServiceType, string> = {
  GROUP_TOUR: 'bg-blue-100 text-blue-900',
  HOTEL: 'bg-emerald-100 text-emerald-900',
  CRUISE: 'bg-cyan-100 text-cyan-900',
  TICKET: 'bg-pink-100 text-pink-900',
  TRANSPORT: 'bg-orange-100 text-orange-900',
  VISA: 'bg-violet-100 text-violet-900',
  OTHER: 'bg-muted text-foreground',
}

function GroupTags({ types }: { types: SupplierServiceType[] }) {
  if (types.length === 0) return <span className="text-xs font-semibold text-amber-700">Chưa phân nhóm</span>
  return (
    <span className="flex flex-wrap gap-1">
      {types.map((t) => (
        <span key={t} className={cn('whitespace-nowrap rounded-full px-2 py-0.5 text-xs', GROUP_TONES[t])}>
          {SUPPLIER_SERVICE_LABELS[t]}
        </span>
      ))}
    </span>
  )
}

const Code = ({ children }: { children: string }) => <span className="rounded-md bg-blue-50 px-1.5 py-0.5 font-mono text-xs font-semibold text-blue-900">{children}</span>

/** Stat cards, search box, group chips and the list itself (table on a computer, cards on a phone). */
export function SupplierDirectory({
  suppliers,
  seesAllProducts,
  onEdit,
}: {
  suppliers: Supplier[]
  seesAllProducts: boolean
  /** undefined = this person may not edit suppliers. */
  onEdit?: (supplier: Supplier) => void
}) {
  const params = useSearchParams()
  const filters = useMemo(() => parseSupplierFilters(Object.fromEntries(params)), [params])
  const stats = useMemo(() => supplierStats(suppliers), [suppliers])
  const counts = useMemo(() => groupCounts(suppliers, filters.status), [suppliers, filters.status])
  const found = useMemo(() => filterSuppliers(suppliers, filters), [suppliers, filters])
  const paged = pageOf(found, filters.page)
  const query = supplierQuery({ ...filters, page: paged.page })
  const only = (gap?: string) => listHref(SUPPLIER_LIST_PATH, { thieu: gap })

  const selects: ListSelect[] = [
    {
      param: 'quan-he',
      label: 'Quan hệ',
      allLabel: 'Mọi quan hệ',
      options: [
        { value: 'direct', label: SUPPLIER_RELATION_LABELS.DIRECT },
        { value: 'agent', label: SUPPLIER_RELATION_LABELS.AGENT },
      ],
      pills: true,
    },
    {
      param: 'tt',
      label: 'Trạng thái',
      allLabel: 'Đang dùng',
      options: [
        { value: 'ngung', label: 'Ngừng dùng' },
        { value: 'tat-ca', label: 'Mọi trạng thái' },
      ],
      pills: true,
    },
    {
      param: 'thieu',
      label: 'Còn thiếu',
      allLabel: 'Tất cả',
      options: [{ value: 'sdt', label: 'Thiếu số điện thoại' }, ...(seesAllProducts ? [{ value: 'san-pham', label: 'Chưa gắn sản phẩm nào' }] : [])],
      pills: true,
      phoneOnly: true,
    },
  ]

  if (suppliers.length === 0) {
    return (
      <p className="rounded-2xl border border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
        Chưa có nhà cung cấp nào. {onEdit ? 'Bấm "Thêm nhà cung cấp" để khai.' : ''}
      </p>
    )
  }

  return (
    <div className="space-y-3">
      <ListStats
        navigate={navigate}
        stats={[
          { key: 'all', label: 'Đang dùng', hint: 'Bấm để xem tất cả', value: stats.active, Icon: Truck, href: only(), active: !hasSupplierFilters(filters) },
          { key: 'sdt', label: 'Thiếu số điện thoại', hint: 'Bấm để lọc', value: stats.noPhone, Icon: PhoneOff, href: only('sdt'), active: filters.gap === 'sdt', warn: true },
          ...(seesAllProducts
            ? [{ key: 'san-pham', label: 'Chưa gắn sản phẩm nào', hint: 'Bấm để lọc', value: stats.noProduct, Icon: PackageOpen, href: only('san-pham'), active: filters.gap === 'san-pham', warn: true }]
            : []),
        ]}
      />
      <ListToolbar
        navigate={navigate}
        basePath={SUPPLIER_LIST_PATH}
        query={query}
        placeholder="Tìm tên, ký hiệu, mã số thuế, số điện thoại, tên khách sạn, tour"
        sheetTitle="Lọc nhà cung cấp"
        selects={selects}
        chips={{
          param: 'nhom',
          label: 'Nhóm',
          allLabel: 'Tất cả',
          allCount: counts.ALL,
          options: [
            ...SUPPLIER_SERVICE_TYPES.map((t) => ({ value: t.toLowerCase(), label: SUPPLIER_SERVICE_LABELS[t], count: counts[t] })),
            ...(counts.NONE || filters.group === 'NONE' ? [{ value: 'none', label: 'Chưa phân nhóm', count: counts.NONE }] : []),
          ],
          shown: 10,
          moreLabel: 'Nhóm khác',
        }}
      />
      <p className="text-sm text-muted-foreground" aria-live="polite">
        <b className="text-foreground">{found.length} nhà cung cấp</b>
      </p>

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
                {paged.rows.map((s) => (
                  <tr key={s.id} className={cn('border-t border-border hover:bg-muted/30', s.status === 'INACTIVE' && 'opacity-60')}>
                    <td className="px-3 py-2"><Code>{s.code}</Code></td>
                    <td className="max-w-[22rem] px-3 py-2">
                      <SupplierName s={s} />
                    </td>
                    <td className="px-3 py-2"><GroupTags types={s.serviceTypes} /></td>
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
            {paged.rows.map((s) => (
              <li key={s.id} className={cn('rounded-xl border border-border bg-card p-3 text-sm', s.status === 'INACTIVE' && 'opacity-60')}>
                <div className="flex items-start gap-2">
                  <Code>{s.code}</Code>
                  <div className="min-w-0 flex-1"><SupplierName s={s} /></div>
                  {onEdit && <EditButton s={s} onEdit={onEdit} />}
                </div>
                <div className="mt-2"><GroupTags types={s.serviceTypes} /></div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <Contact s={s} />
                  <Products s={s} seesAll={seesAllProducts} />
                </div>
              </li>
            ))}
          </ul>

          <ListPager navigate={navigate} basePath={SUPPLIER_LIST_PATH} query={query} page={paged.page} pages={paged.pages} total={paged.total} noun="nhà cung cấp" />
        </>
      )}
    </div>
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
      {s.contactName && <span className="block text-xs text-muted-foreground">{s.contactName}</span>}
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
