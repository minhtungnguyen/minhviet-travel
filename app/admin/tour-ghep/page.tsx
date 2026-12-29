import type { Metadata } from 'next'
import Link from 'next/link'
import { ChevronDown, Layers, MapPin, Plus, Sparkles, Upload } from 'lucide-react'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { loadGroupTourAdmin, isMissingTable, loadTourSuppliers } from '@/app/admin/tour-ghep/load'
import { ListPager } from '@/components/admin/list/list-pager'
import { ListStats } from '@/components/admin/list/list-stats'
import { ListToolbar, type ListSelect } from '@/components/admin/list/list-toolbar'
import { TrashLink } from '@/components/admin/trash/trash-link'
import { TourListTable } from '@/components/admin/group-tours/tour-list-table'
import { listHref, pageOf, type RawParams } from '@/lib/admin-list/core'
import {
  TOUR_GAPS,
  TOUR_GAP_LABEL,
  TOUR_LIST_PATH,
  filterTourList,
  parseTourListFilters,
  placeCounts,
  sortTourList,
  toTourListItem,
  tourListQuery,
  tourListStats,
} from '@/lib/group-tours/admin-list'
import { countPendingSuggestions } from '@/lib/group-tours/compare'
import { GROUP_TOUR_PATHS, todayInVietnam } from '@/lib/group-tours/derive'
import type { GroupTourMarket } from '@/modules/group-tours/schemas/group-tour.schema'

export const metadata: Metadata = { title: 'Tour ghép | Minh Việt Travel Admin' }

const MARKETS: { value: GroupTourMarket; label: string }[] = [
  { value: 'INTERNATIONAL', label: 'Quốc tế' },
  { value: 'DOMESTIC', label: 'Trong nước' },
]

export default async function AdminGroupToursPage({ searchParams }: { searchParams: Promise<RawParams> }) {
  const params = await searchParams
  const filters = parseTourListFilters(params)
  const { market } = filters
  const actor = await resolveActor()
  if (!hasPermission(actor, 'group_tour.read')) return <AdminUnauthorized />

  const { service, websiteId } = await loadGroupTourAdmin(typeof params.websiteId === 'string' ? params.websiteId : undefined)
  const today = todayInVietnam()
  let rows: Awaited<ReturnType<typeof service.listForAdminTable>> = []
  let setupMissing = false
  const [loaded, suppliers] = websiteId
    ? await Promise.all([
        service.listForAdminTable(actor, websiteId, today).catch((error: unknown) => {
          if (!isMissingTable(error)) throw error
          return null
        }),
        loadTourSuppliers(actor, websiteId),
      ])
    : [[], null]
  if (loaded) rows = loaded
  else setupMissing = true

  const items = rows.map((row) => toTourListItem(row, today))
  const stats = tourListStats(items, market)
  const found = sortTourList(filterTourList(items, filters, today), filters.sort)
  const paged = pageOf(found, filters.page)
  const places = placeCounts(items, filters, today)
  // Searching in one tab says when the other tab has matches too.
  const other = MARKETS.find((m) => m.value !== market)!
  const elsewhere = filters.q ? filterTourList(items, parseTourListFilters({ market: other.value, q: filters.q }), today).length : 0

  const query = tourListQuery({ ...filters, page: paged.page })
  const only = (change: Record<string, string>) => listHref(TOUR_LIST_PATH, { market, ...change })
  const domestic = market === 'DOMESTIC'
  const supplierNames = suppliers && new Map(suppliers.map((s) => [s.id, s.fullName]))
  const inUse = new Set(items.filter((t) => t.market === market).map((t) => t.supplierId))
  const gaps = TOUR_GAPS.filter((gap) => gap !== 'ncc' || suppliers)

  const selects: ListSelect[] = [
    ...(suppliers
      ? [{ param: 'ncc', label: 'Nhà cung cấp', allLabel: 'Mọi nhà cung cấp', options: suppliers.filter((s) => inUse.has(s.id) || s.id === filters.supplier).map((s) => ({ value: s.id, label: `${s.code} · ${s.fullName}` })) }]
      : []),
    {
      param: 'di',
      label: 'Ngày đi',
      allLabel: 'Mọi ngày đi',
      options: [
        { value: '7', label: '7 ngày tới' },
        { value: '30', label: '30 ngày tới' },
        { value: 'khoang', label: 'Chọn khoảng ngày' },
      ],
      range: { option: 'khoang', from: 'tu', to: 'den' },
      pills: true,
    },
    { param: 'thieu', label: 'Còn thiếu', allLabel: 'Tất cả', options: gaps.map((gap) => ({ value: gap, label: TOUR_GAP_LABEL[gap] })), pills: true, phoneOnly: true },
    {
      param: 'tt',
      label: 'Trạng thái',
      allLabel: 'Mọi trạng thái',
      options: [
        { value: 'hien', label: 'Đang hiển thị' },
        { value: 'nhap', label: 'Nháp' },
        { value: 'an', label: 'Đã ẩn' },
      ],
      pills: true,
    },
    {
      param: 'sap',
      label: 'Sắp xếp',
      allLabel: 'Ngày đi gần nhất',
      options: [
        { value: 'gia-tang', label: 'Giá thấp trước' },
        { value: 'gia-giam', label: 'Giá cao trước' },
        { value: 'moi', label: 'Mới cập nhật' },
      ],
      pills: true,
      sort: true,
    },
  ]

  const canManage = hasPermission(actor, 'group_tour.manage')
  // Same shared AI Import queue as AI Hub › Nhập bằng AI — a shortcut, not a second engine.
  const canAiImport = hasPermission(actor, 'ai_import.run')
  const suggestionCount = canManage ? countPendingSuggestions(rows.filter((t) => t.market === market)) : 0
  const tools = [
    { href: `/admin/tour-ghep/goi-y-gom-nhom?market=${market}`, label: 'Gợi ý gom nhóm', hint: 'Các tour hệ thống thấy giống hành trình, chờ bấm Đồng ý hoặc Bỏ qua', Icon: Layers, count: suggestionCount },
    { href: '/admin/tour-ghep/diem-don', label: 'Danh mục điểm đón', hint: 'Khu vực và địa điểm đón dùng chung cho mọi tour', Icon: MapPin, count: 0 },
    { href: '/admin/tour-ghep/nhap', label: 'Nhập JSON hàng loạt', hint: 'Nhập hoặc xuất nhiều tour bằng file JSON', Icon: Upload, count: 0 },
  ]

  return (
    <div className="max-w-7xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold text-foreground">Tour ghép</h1>
        {(canManage || canAiImport) && !setupMissing && (
          <div className="flex flex-wrap gap-2">
            {canManage && (
              <details className="group relative">
                <summary className="inline-flex h-10 cursor-pointer list-none items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-semibold text-foreground hover:bg-secondary [&::-webkit-details-marker]:hidden">
                  Công cụ
                  {suggestionCount > 0 && (
                    <span className="rounded-full bg-sky-600 px-2 text-xs text-white" title={`${suggestionCount} gợi ý gom nhóm đang chờ`}>
                      {suggestionCount}
                    </span>
                  )}
                  <ChevronDown className="size-4 group-open:rotate-180" aria-hidden />
                </summary>
                <div className="absolute left-0 z-30 mt-1 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-card p-1.5 shadow-lg md:left-auto md:right-0">
                  {tools.map(({ href, label, hint, Icon, count }) => (
                    <Link key={href} href={href} className="flex gap-2.5 rounded-lg px-3 py-2 text-sm hover:bg-secondary">
                      <Icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                      <span>
                        <span className="font-semibold">
                          {label}
                          {count > 0 && ` (${count})`}
                        </span>
                        <span className="block text-xs text-muted-foreground">{hint}</span>
                      </span>
                    </Link>
                  ))}
                </div>
              </details>
            )}
            {canAiImport && (
              <Link
                href="/admin/nhap-ai"
                title="Tải file Word, PDF, poster hoặc ảnh bảng giá của nhà cung cấp; AI đọc thành bản nháp chờ duyệt"
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-fuchsia-300 bg-fuchsia-50 px-4 text-sm font-semibold text-fuchsia-800 hover:bg-fuchsia-100"
              >
                <Sparkles className="size-4" /> Nhập bằng AI
              </Link>
            )}
            {canManage && (
              <Link href={`/admin/tour-ghep/new?market=${market}`} className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-deep">
                <Plus className="size-4" /> Thêm tour
              </Link>
            )}
          </div>
        )}
      </div>

      <div className="inline-flex rounded-full bg-secondary p-1 text-sm">
        {MARKETS.map((m) => (
          <Link
            key={m.value}
            href={listHref(TOUR_LIST_PATH, { market: m.value })}
            aria-current={m.value === market ? 'page' : undefined}
            className={`rounded-full px-4 py-1.5 font-medium ${m.value === market ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground'}`}
          >
            {m.label} {!setupMissing && <span className="font-semibold text-primary">{tourListStats(items, m.value).total}</span>}
          </Link>
        ))}
      </div>

      {setupMissing ? (
        <p className="rounded-lg bg-warning/15 px-4 py-3 text-sm text-foreground">
          Không đọc được danh sách tour ghép từ cơ sở dữ liệu. Tải lại trang; nếu vẫn vậy, kiểm tra các migration 0031, 0052, 0061 và 0062 đã chạy chưa.
        </p>
      ) : (
        <>
          <ListStats
            stats={[
              { key: 'hien', label: 'Đang hiển thị', value: stats.published, href: only({ tt: 'hien' }), active: filters.status === 'hien' && !filters.gap },
              ...gaps.map((gap) => ({ key: gap, label: TOUR_GAP_LABEL[gap], value: stats.gaps[gap], href: only({ thieu: gap }), active: filters.gap === gap, warn: true })),
            ]}
          />
          <ListToolbar
            key={market}
            basePath={TOUR_LIST_PATH}
            query={query}
            placeholder="Tìm tên, mã, nơi đến, điểm đón"
            sheetTitle="Lọc tour ghép"
            selects={selects}
            chips={{
              param: 'noi',
              label: domestic ? 'Nơi đến' : 'Nước',
              allLabel: domestic ? 'Mọi nơi đến' : 'Tất cả nước',
              allCount: places.total,
              options: places.places,
              moreLabel: domestic ? 'Nơi khác' : 'Nước khác',
            }}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground" aria-live="polite">
              <b className="text-foreground">{found.length.toLocaleString('vi-VN')} tour</b>
              {elsewhere > 0 && (
                <Link href={listHref(TOUR_LIST_PATH, { market: other.value, q: filters.q })} className="text-primary hover:underline">
                  Còn {elsewhere} tour khớp &quot;{filters.q}&quot; ở mục {other.label}
                </Link>
              )}
            </p>
            {canManage && <TrashLink kind="tour-ghep" />}
          </div>
          <TourListTable
            rows={paged.rows}
            backQuery={listHref('', query, { trang: query.trang }).slice(1)}
            supplierNames={supplierNames}
            canDelete={(live) => canManage && (!live || hasPermission(actor, 'group_tour.publish'))}
            empty={stats.total ? 'Không có tour nào khớp. Thử gõ ít chữ hơn hoặc xóa bộ lọc.' : 'Chưa có tour nào. Thêm tay, dùng Nhập bằng AI hoặc Nhập JSON hàng loạt.'}
          />
          <ListPager basePath={TOUR_LIST_PATH} query={query} page={paged.page} pages={paged.pages} total={paged.total} noun="tour" />
        </>
      )}
      <p className="text-xs text-muted-foreground">
        Khách xem ở {GROUP_TOUR_PATHS[market]}; ngày khởi hành đã qua tự ẩn. Tiêu đề, ảnh bìa và chữ trên trang đó sửa ở Nội dung trang → {domestic ? 'Tour ghép trong nước' : 'Tour ghép quốc tế'}.
      </p>
    </div>
  )
}
