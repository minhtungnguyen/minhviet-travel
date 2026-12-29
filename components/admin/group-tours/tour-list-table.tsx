import Image from 'next/image'
import { optimizedSrc } from '@/lib/media/optimized-image'
import Link from 'next/link'
import { ExternalLink, ImageOff, Star, StickyNote } from 'lucide-react'
import { formatDate, formatMillions, GROUP_TOUR_PATHS, recurrenceLabel } from '@/lib/group-tours/derive'
import { TrashRowButton } from '@/components/admin/trash/trash-row-button'
import { deleteGroupTourAction } from '@/app/admin/tour-ghep/actions'
import type { TourGap, TourListItem } from '@/lib/group-tours/admin-list'
import { GALLERY_MIN } from '@/lib/group-tours/gallery-rules'
import { cn } from '@/lib/utils'

const STATUS: Record<TourListItem['status'], { label: string; className: string }> = {
  PUBLISHED: { label: 'Hiển thị', className: 'bg-success/15 text-success' },
  DRAFT: { label: 'Nháp', className: 'bg-secondary text-secondary-foreground' },
  ARCHIVED: { label: 'Đã ẩn', className: 'bg-muted text-muted-foreground' },
}

/** Hosts next.config.mjs lets the image optimizer read; other addresses are loaded as they are. */
const optimizable = (src: string) => src.startsWith('/') || /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\//.test(src)

function Thumb({ src, className }: { src?: string; className: string }) {
  if (!src) {
    return (
      <span className={cn('flex items-center justify-center bg-secondary text-muted-foreground', className)}>
        <ImageOff className="size-4" aria-label="Chưa có ảnh" />
      </span>
    )
  }
  if (optimizable(src)) return <Image src={src} alt="" width={128} height={96} className={cn('object-cover', className)} />
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={optimizedSrc(src, 256)} alt="" loading="lazy" className={cn('object-cover', className)} />
}

const gapText = (t: TourListItem, gap: TourGap) =>
  ({ 'diem-don': 'Điểm đón', gia: 'Giá', anh: `Ảnh ${t.photos}/${GALLERY_MIN}`, ncc: 'NCC', lich: 'Hết lịch' })[gap]

function Gaps({ t, editHref }: { t: TourListItem; editHref: string }) {
  if (t.gaps.length === 0) return <span className="text-xs font-medium text-success">Đủ</span>
  const tag = 'inline-block whitespace-nowrap rounded-md bg-amber-100 px-1.5 py-0.5 text-xs text-amber-900'
  return (
    <span className="flex flex-wrap gap-1">
      {t.gaps.map((gap) =>
        gap === 'diem-don' ? (
          <Link key={gap} href={`${editHref}#diem-don`} title={t.pickupTotal ? `${t.pickupIncomplete}/${t.pickupTotal} điểm đón còn thiếu thông tin` : 'Chưa có điểm đón'} className={cn(tag, 'relative z-10 hover:underline')}>
            {gapText(t, gap)}
          </Link>
        ) : (
          <span key={gap} className={tag}>
            {gapText(t, gap)}
          </span>
        ),
      )}
    </span>
  )
}

function Marks({ t }: { t: TourListItem }) {
  return (
    <>
      {t.isFeatured && (
        <span title="Nổi bật" className="ml-1.5 inline-flex align-middle text-amber-500">
          <Star className="size-3.5 fill-current" aria-label="Nổi bật" />
        </span>
      )}
      {t.internalNote && (
        <span title={`Ghi chú nội bộ: ${t.internalNote.slice(0, 300)}`} className="ml-1.5 inline-flex align-middle text-muted-foreground">
          <StickyNote className="size-3.5" aria-label="Có ghi chú nội bộ" />
        </span>
      )}
    </>
  )
}

const Meta = ({ t }: { t: TourListItem }) => (
  <span className="text-xs text-muted-foreground">
    {t.displayCode ? <span className="rounded bg-blue-50 px-1.5 py-0.5 font-mono font-semibold text-blue-900">{t.displayCode}</span> : 'Chưa có mã'} · {t.durationDays}N{t.durationNights}Đ
    <Marks t={t} />
  </span>
)

function Departure({ t }: { t: TourListItem }) {
  const dated = t.departures.find((d) => d.departureDate === t.next && d.status !== 'CANCELLED')
  if (t.recurrence && t.next) {
    return (
      <>
        <span className="font-medium text-emerald-700">{recurrenceLabel(t.recurrence).replace('Khởi hành h', 'H')}</span>
        {t.upcoming > 0 && <span className="block text-xs text-muted-foreground">và {t.upcoming} ngày riêng</span>}
      </>
    )
  }
  if (!t.next) return <span className="text-muted-foreground">Hết lịch</span>
  return (
    <>
      {formatDate(t.next).dmy}
      <span className="block text-xs text-muted-foreground">{dated?.status === 'FULL' ? 'đã hết chỗ' : `${t.upcoming} ngày sắp tới`}</span>
    </>
  )
}

/** Admin → Tour ghép: one short row per tour (table on a computer, cards on a phone). Rows come filtered and paged. */
export function TourListTable({
  rows,
  backQuery,
  supplierNames,
  empty,
  canDelete,
}: {
  rows: TourListItem[]
  /** The address of this list, carried to the edit page so "Danh sách tour ghép" returns here. */
  backQuery: string
  /** Supplier id → name; null when this person may not see suppliers. */
  supplierNames: Map<string, string> | null
  empty: string
  /** Whether this person may delete a tour that is (or is not) live. */
  canDelete: (live: boolean) => boolean
}) {
  if (rows.length === 0) return <p className="rounded-xl border border-border bg-card px-4 py-10 text-center text-sm text-muted-foreground">{empty}</p>
  const domestic = rows[0].market === 'DOMESTIC'
  const editHref = (t: TourListItem) => `/admin/tour-ghep/${t.id}?ve=${encodeURIComponent(backQuery)}`
  const price = (t: TourListItem) => (t.priceFrom ? formatMillions(t.priceFrom) : 'Liên hệ')
  const supplier = (t: TourListItem) => (t.supplierId ? (supplierNames?.get(t.supplierId) ?? 'Đã gắn') : null)
  const status = (t: TourListItem) => <span className={cn('whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium', STATUS[t.status].className)}>{STATUS[t.status].label}</span>

  const remove = (t: TourListItem) => {
    const live = t.status === 'PUBLISHED'
    return canDelete(live) && <TrashRowButton kind="tour-ghep" id={t.id} name={t.name} noun="tour" live={live} action={deleteGroupTourAction} />
  }

  return (
    <>
      <div className="hidden overflow-x-auto rounded-xl border border-border bg-card md:block">
        <table className="w-full text-sm">
          <thead className="bg-secondary/50 text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-3 py-2.5 font-medium" colSpan={2}>
                Tour
              </th>
              <th className="px-3 py-2.5 font-medium">{domestic ? 'Nơi đến' : 'Nước'}</th>
              {supplierNames && <th className="whitespace-nowrap px-3 py-2.5 font-medium">Nhà cung cấp</th>}
              <th className="px-3 py-2.5 font-medium">Khởi hành gần nhất</th>
              <th className="whitespace-nowrap px-3 py-2.5 font-medium">Giá từ</th>
              <th className="whitespace-nowrap px-3 py-2.5 font-medium">Còn thiếu</th>
              <th className="whitespace-nowrap px-3 py-2.5 font-medium">Trạng thái</th>
              <th className="py-2.5 pr-1">
                <span className="sr-only">Xem trên web, xóa</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.id} className="border-t border-border hover:bg-secondary/30">
                <td className="w-20 py-2 pl-3">
                  <Link href={editHref(t)} tabIndex={-1} aria-hidden>
                    <Thumb src={t.cover} className="h-11 w-15 rounded-md" />
                  </Link>
                </td>
                <td className="min-w-64 px-3 py-2">
                  <Link href={editHref(t)} title={t.name} className="line-clamp-2 font-semibold text-foreground hover:text-primary">
                    {t.name}
                  </Link>
                  <Meta t={t} />
                </td>
                <td className="px-3 py-2">
                  {t.places.map((place, i) => (
                    <span key={place} className="block whitespace-nowrap">
                      {place}
                      {i < t.places.length - 1 && ','}
                    </span>
                  ))}
                </td>
                {supplierNames && <td className="px-3 py-2">{supplier(t) ?? <span className="whitespace-nowrap text-xs text-muted-foreground">Chưa gắn</span>}</td>}
                <td className="whitespace-nowrap px-3 py-2">
                  <Departure t={t} />
                </td>
                <td className="whitespace-nowrap px-3 py-2 font-semibold">{price(t)}</td>
                <td className="min-w-36 px-3 py-2">
                  <Gaps t={t} editHref={editHref(t)} />
                </td>
                <td className="px-3 py-2">{status(t)}</td>
                <td className="whitespace-nowrap py-2 pr-1 text-right">
                  {t.status === 'PUBLISHED' && (
                    <a href={`${GROUP_TOUR_PATHS[t.market]}/${t.slug}`} target="_blank" rel="noopener noreferrer" className="mr-1 inline-flex align-middle text-muted-foreground hover:text-primary" aria-label={`Xem ${t.name} trên web`}>
                      <ExternalLink className="size-4" />
                    </a>
                  )}
                  {remove(t)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="space-y-2.5 md:hidden">
        {rows.map((t) => (
          <li key={t.id} className="relative flex gap-3 rounded-xl border border-border bg-card p-3 text-sm">
            <Thumb src={t.cover} className="size-20 shrink-0 rounded-lg" />
            <div className="min-w-0 flex-1 space-y-1">
              <Link href={editHref(t)} className="line-clamp-2 font-semibold leading-snug text-foreground after:absolute after:inset-0">
                {t.name}
              </Link>
              <Meta t={t} />
              <div className="flex items-start justify-between gap-2">
                <span>
                  <Departure t={t} />
                </span>
                <b className="whitespace-nowrap">{price(t)}</b>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {t.status !== 'PUBLISHED' && status(t)}
                <Gaps t={t} editHref={editHref(t)} />
                <span className="-my-1 ml-auto">{remove(t)}</span>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}
