import Link from 'next/link'
import { ExternalLink, ImageOff, MessageSquareWarning } from 'lucide-react'
import { PROPERTY_TYPE_LABELS } from '@/lib/showroom/hotel-spec'
import { cruiseGroupOf } from '@/lib/showroom/cruise-groups'
import {
  ADMIN_PAGE_SIZE,
  MIN_PHOTOS,
  hasActiveFilters,
  isUnverifiedStar,
  pageCount,
  pageWindow,
  rangeLabel,
  showroomAdminHref,
  type ShowroomAdminFilters,
} from '@/lib/showroom/admin-filters'
import type { ShowroomAdminRow } from '@/modules/showroom/infrastructure/showroom.repository'
import type { ShowroomArea } from '@/modules/showroom/schemas/showroom.schema'

const STATUS_LABEL: Record<string, { label: string; className: string }> = {
  PUBLISHED: { label: 'Đang hiển thị', className: 'bg-success/15 text-success' },
  DRAFT: { label: 'Nháp', className: 'bg-secondary text-secondary-foreground' },
  ARCHIVED: { label: 'Đã ẩn', className: 'bg-muted text-muted-foreground' },
}
const STAR_BASIS_SHORT: Record<string, string> = { OFFICIAL: 'Đã công nhận', SUPPLIER: 'Theo tài liệu KS' }

const formatDate = (iso?: string) =>
  iso ? new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(iso)) : '—'

function StatusBadge({ status }: { status: string }) {
  const s = STATUS_LABEL[status]
  return <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${s?.className ?? ''}`}>{s?.label ?? status}</span>
}

function Stars({ row }: { row: ShowroomAdminRow }) {
  if (isUnverifiedStar(row)) {
    return <span className="whitespace-nowrap rounded-full bg-warning/15 px-2 py-0.5 text-xs font-semibold text-warning-foreground">Chưa xác minh sao</span>
  }
  return (
    <span className="whitespace-nowrap">
      <span className="tracking-wider text-amber-500" aria-label={`${row.starRating} sao`}>{'★'.repeat(row.starRating ?? 0)}</span>
      {row.starBasis && STAR_BASIS_SHORT[row.starBasis] && <span className="block text-[11px] text-muted-foreground">{STAR_BASIS_SHORT[row.starBasis]}</span>}
    </span>
  )
}

function Photos({ count }: { count: number }) {
  const low = count < MIN_PHOTOS
  return (
    <span className={`whitespace-nowrap font-semibold ${low ? 'text-amber-700' : 'text-foreground'}`}>
      {count}
      {low && <span className="ml-1 text-xs font-normal">thiếu</span>}
    </span>
  )
}

function Thumb({ src, className }: { src?: string; className: string }) {
  if (!src) {
    return (
      <span className={`${className} flex items-center justify-center bg-secondary text-muted-foreground`}>
        <ImageOff className="size-4" aria-label="Chưa có ảnh" />
      </span>
    )
  }
  // Plain <img>: staff-only thumbnail, photos come from many hosts (Supabase, supplier sites).
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" loading="lazy" className={`${className} object-cover`} />
}

/**
 * Admin list of ships or hotels: a table on desktop, cards on phones, and
 * page links. Rows come already filtered and paged from the database.
 */
export function ShowroomAdminTable({
  filters,
  rows,
  total,
  areas,
  supplierCodes,
  basePath,
  noun,
}: {
  filters: ShowroomAdminFilters
  rows: ShowroomAdminRow[]
  total: number
  areas: ShowroomArea[]
  /** supplier id → code, only when this person may see suppliers. */
  supplierCodes: Map<string, string> | null
  basePath: string
  noun: string
}) {
  const hotel = filters.kind === 'HOTEL'
  const areaById = new Map(areas.map((area) => [area.id, area]))
  const pages = pageCount(total)
  const page = Math.min(filters.page, pages)
  const supplierCell = (row: ShowroomAdminRow) =>
    row.supplierId ? <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[11px]">{supplierCodes?.get(row.supplierId) ?? 'Đã gắn'}</span> : <span className="text-muted-foreground">Chưa gắn</span>
  const groupLabel = (areaId: string) => {
    const area = areaById.get(areaId)
    return area ? (cruiseGroupOf(area) === 'RIVER' ? 'Sông' : 'Biển & vịnh') : '—'
  }
  const NoteIcon = ({ row }: { row: ShowroomAdminRow }) =>
    row.verificationNote ? (
      <span title={`Cần xác nhận: ${row.verificationNote}`} className="ml-1 inline-flex align-middle text-amber-600">
        <MessageSquareWarning className="size-3.5" aria-label="Có ghi chú cần xác nhận" />
      </span>
    ) : null
  const viewLink = (row: ShowroomAdminRow) =>
    row.status === 'PUBLISHED' ? (
      <a href={`${basePath}/${row.slug}`} target="_blank" rel="noopener noreferrer" className="inline-flex text-muted-foreground hover:text-primary" aria-label={`Xem ${row.name} trên web`}>
        <ExternalLink className="size-4" />
      </a>
    ) : null

  if (rows.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-card px-4 py-10 text-center text-sm text-muted-foreground">
        {total === 0 && !hasActiveFilters(filters) ? `Chưa có ${noun} nào.` : `Không có ${noun} nào khớp bộ lọc.`}{' '}
        <Link href={showroomAdminHref(filters, { q: '', area: undefined, group: undefined, type: undefined, stars: undefined, supplier: undefined, status: undefined, missingPhotos: false })} className="font-medium text-primary underline">
          Xem tất cả
        </Link>
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card max-md:border-0 max-md:bg-transparent">
      {/* Desktop table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-sm">
          <thead className="bg-secondary/50 text-left text-xs text-muted-foreground">
            <tr>
              <th className="w-16 px-3 py-2.5" />
              <th className="px-3 py-2.5 font-medium">Tên · slug{hotel ? ' · mã nội bộ' : ''}</th>
              <th className="px-3 py-2.5 font-medium">Khu vực</th>
              <th className="px-3 py-2.5 font-medium">{hotel ? 'Loại' : 'Nhóm'}</th>
              <th className="px-3 py-2.5 font-medium">{hotel ? 'Hạng sao' : 'Hạng (nhãn)'}</th>
              {hotel && supplierCodes && <th className="px-3 py-2.5 font-medium" title="Nhà cung cấp">NCC</th>}
              <th className="px-3 py-2.5 font-medium">Ảnh</th>
              <th className="px-3 py-2.5 font-medium">Trạng thái</th>
              <th className="px-3 py-2.5 font-medium">Cập nhật</th>
              <th className="px-3 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-t border-border hover:bg-secondary/30">
                <td className="px-3 py-2">
                  <Link href={`/admin/showroom/${row.id}`} tabIndex={-1} aria-hidden>
                    <Thumb src={row.coverSrc} className="h-10 w-14 rounded-md" />
                  </Link>
                </td>
                <td className="px-3 py-2">
                  <Link href={`/admin/showroom/${row.id}`} className="font-medium text-foreground hover:text-primary">{row.name}</Link>
                  <NoteIcon row={row} />
                  <p className="text-xs text-muted-foreground">
                    {basePath}/{row.slug}
                    {row.internalCode && <span className="ml-1.5 rounded bg-secondary px-1.5 py-0.5 font-mono text-[11px] text-foreground">{row.internalCode}</span>}
                  </p>
                </td>
                <td className="px-3 py-2 text-muted-foreground">{areaById.get(row.areaId)?.name ?? '—'}</td>
                <td className="whitespace-nowrap px-3 py-2">{hotel ? (row.propertyType ? PROPERTY_TYPE_LABELS[row.propertyType] : '—') : groupLabel(row.areaId)}</td>
                <td className="px-3 py-2">{hotel ? <Stars row={row} /> : <span className="text-muted-foreground">{row.classLabel ?? '—'}</span>}</td>
                {hotel && supplierCodes && <td className="px-3 py-2">{supplierCell(row)}</td>}
                <td className="px-3 py-2"><Photos count={row.photoCount} /></td>
                <td className="px-3 py-2"><StatusBadge status={row.status} /></td>
                <td className="whitespace-nowrap px-3 py-2 text-xs text-muted-foreground">{formatDate(row.updatedAt)}</td>
                <td className="px-3 py-2 text-right">{viewLink(row)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Phone cards */}
      <ul className="space-y-2 md:hidden">
        {rows.map((row) => (
          <li key={row.id} className="relative flex gap-3 rounded-xl border border-border bg-card p-2.5">
            <Thumb src={row.coverSrc} className="h-16 w-20 shrink-0 rounded-lg" />
            <div className="min-w-0 flex-1">
              <Link href={`/admin/showroom/${row.id}`} className="font-semibold leading-snug text-foreground after:absolute after:inset-0">
                {row.name}
              </Link>
              <NoteIcon row={row} />
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <StatusBadge status={row.status} />
                {hotel ? <Stars row={row} /> : row.classLabel && <span className="text-xs text-muted-foreground">{row.classLabel}</span>}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {areaById.get(row.areaId)?.name ?? '—'} · {hotel ? (row.propertyType ? PROPERTY_TYPE_LABELS[row.propertyType] : '—') : groupLabel(row.areaId)}
                {hotel && supplierCodes && <> · {row.supplierId ? supplierCodes.get(row.supplierId) ?? 'Đã gắn NCC' : 'Chưa gắn NCC'}</>} ·{' '}
                <span className={row.photoCount < MIN_PHOTOS ? 'font-semibold text-amber-700' : 'font-semibold text-foreground'}>{row.photoCount} ảnh</span>
              </p>
            </div>
          </li>
        ))}
      </ul>

      <nav aria-label="Phân trang" className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-3 py-2.5 text-xs text-muted-foreground max-md:mt-2 max-md:border-0 max-md:px-0">
        <span>
          Hiển thị {rangeLabel(page, total)} {noun} · {ADMIN_PAGE_SIZE} mục mỗi trang
        </span>
        {pages > 1 && (
          <div className="flex items-center gap-1">
            <PageLink filters={filters} page={page - 1} disabled={page <= 1} label="‹ Trước" />
            {pageWindow(page, pages).map((n, index) =>
              n === null ? (
                <span key={`gap-${index}`} className="px-1">…</span>
              ) : (
                <PageLink key={n} filters={filters} page={n} current={n === page} label={String(n)} />
              ),
            )}
            <PageLink filters={filters} page={page + 1} disabled={page >= pages} label="Sau ›" />
          </div>
        )}
      </nav>
    </div>
  )
}

function PageLink({ filters, page, label, current, disabled }: { filters: ShowroomAdminFilters; page: number; label: string; current?: boolean; disabled?: boolean }) {
  const base = 'inline-flex h-8 min-w-8 items-center justify-center rounded-lg border px-2.5 text-xs'
  if (disabled) return <span className={`${base} border-border opacity-40`}>{label}</span>
  return (
    <Link
      href={showroomAdminHref(filters, { page })}
      aria-current={current ? 'page' : undefined}
      className={`${base} ${current ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background text-foreground hover:border-primary'}`}
    >
      {label}
    </Link>
  )
}
