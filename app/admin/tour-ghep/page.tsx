import type { Metadata } from 'next'
import Link from 'next/link'
import { ExternalLink, Layers, MapPin, Plus, Sparkles, Upload } from 'lucide-react'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { loadGroupTourAdmin, isMissingTable } from '@/app/admin/tour-ghep/load'
import { anyTourCode } from '@/lib/group-tours/tour-code'
import { formatDate, formatMillions, GROUP_TOUR_PATHS, recurrenceLabel, todayInVietnam, tourPriceFrom, upcomingDepartures } from '@/lib/group-tours/derive'
import type { GroupTour, GroupTourMarket } from '@/modules/group-tours/schemas/group-tour.schema'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { PickupRepository } from '@/lib/group-tour-pickups/repository'
import { needsPickupWork } from '@/lib/group-tour-pickups/schema'
import { pendingSuggestions } from '@/lib/group-tours/compare'

const MISSING_PICKUPS = 'diem-don'

export const metadata: Metadata = { title: 'Tour ghép | Minh Việt Travel Admin' }

const STATUS_LABEL: Record<string, { label: string; className: string }> = {
  PUBLISHED: { label: 'Đang hiển thị', className: 'bg-success/15 text-success' },
  DRAFT: { label: 'Nháp', className: 'bg-secondary text-secondary-foreground' },
  ARCHIVED: { label: 'Đã ẩn', className: 'bg-muted text-muted-foreground' },
}

const MARKETS: { value: GroupTourMarket; label: string }[] = [
  { value: 'INTERNATIONAL', label: 'Quốc tế' },
  { value: 'DOMESTIC', label: 'Trong nước' },
]

export default async function AdminGroupToursPage({ searchParams }: { searchParams: Promise<{ market?: string; websiteId?: string; thieu?: string }> }) {
  const params = await searchParams
  const market: GroupTourMarket = params.market === 'DOMESTIC' ? 'DOMESTIC' : 'INTERNATIONAL'
  const actor = await resolveActor()
  if (!hasPermission(actor, 'group_tour.read')) return <AdminUnauthorized />

  const { service, websiteId } = await loadGroupTourAdmin(params.websiteId)
  let tours: GroupTour[] = []
  let setupMissing = false
  if (websiteId) {
    try {
      tours = await service.listForAdmin(actor, websiteId, market)
    } catch (error) {
      if (!isMissingTable(error)) throw error
      setupMissing = true
    }
  }
  const canManage = hasPermission(actor, 'group_tour.manage')
  // Same shared AI Import queue as AI Hub › Nhập bằng AI — a shortcut, not a second engine.
  const canAiImport = hasPermission(actor, 'ai_import.run')
  const today = todayInVietnam()
  // Migration 0062: null = not on this database yet, the filter stays hidden.
  const pickups = tours.length ? await new PickupRepository(await getServerSupabaseClient()).summaries(tours.map((t) => t.id)) : null
  const missingPickups = pickups ? tours.filter((t) => needsPickupWork(pickups.get(t.id))) : []
  const onlyMissing = Boolean(pickups) && params.thieu === MISSING_PICKUPS
  const shown = onlyMissing ? missingPickups : tours
  const suggestionCount = pendingSuggestions(tours).length

  return (
    <div className="max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">Tour ghép</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Tour quốc tế hiện ở {GROUP_TOUR_PATHS.INTERNATIONAL}, tour trong nước ở {GROUP_TOUR_PATHS.DOMESTIC}, mỗi loại một khối trên trang chủ.
            Ngày khởi hành đã qua tự ẩn trên web.
          </p>
        </div>
        {(canManage || canAiImport) && !setupMissing && (
          <div className="flex flex-wrap gap-2">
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
              <>
                <Link
                  href={`/admin/tour-ghep/goi-y-gom-nhom?market=${market}`}
                  title="Các tour hệ thống thấy giống hành trình, chờ bấm Đồng ý hoặc Bỏ qua"
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-sky-300 bg-sky-50 px-4 text-sm font-semibold text-sky-900 hover:bg-sky-100"
                >
                  <Layers className="size-4" /> Gợi ý gom nhóm{suggestionCount > 0 && <span className="rounded-full bg-sky-600 px-2 text-xs text-white">{suggestionCount}</span>}
                </Link>
                <Link
                  href="/admin/tour-ghep/diem-don"
                  title="Khu vực và địa điểm đón dùng chung cho mọi tour"
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-border px-4 text-sm font-semibold text-foreground hover:bg-secondary"
                >
                  <MapPin className="size-4" /> Danh mục điểm đón
                </Link>
                <Link
                  href="/admin/tour-ghep/nhap"
                  title="Nhập hoặc xuất nhiều tour bằng file JSON theo định dạng minhviet.group-tours.v1"
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-border px-4 text-sm font-semibold text-foreground hover:bg-secondary"
                >
                  <Upload className="size-4" /> Nhập JSON hàng loạt
                </Link>
                <Link
                  href={`/admin/tour-ghep/new?market=${market}`}
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-deep"
                >
                  <Plus className="size-4" /> Thêm tour
                </Link>
              </>
            )}
          </div>
        )}
      </div>

      <div className="inline-flex rounded-full bg-secondary p-1 text-sm">
        {MARKETS.map((m) => (
          <Link
            key={m.value}
            href={`/admin/tour-ghep?market=${m.value}`}
            className={`rounded-full px-4 py-1.5 font-medium ${m.value === market ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground'}`}
          >
            {m.label}
          </Link>
        ))}
      </div>

      {pickups && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Link
            href={`/admin/tour-ghep?market=${market}`}
            className={`rounded-lg border px-3 py-1.5 ${onlyMissing ? 'border-border text-muted-foreground' : 'border-primary bg-primary text-primary-foreground'}`}
          >
            Tất cả ({tours.length})
          </Link>
          <Link
            href={`/admin/tour-ghep?market=${market}&thieu=${MISSING_PICKUPS}`}
            className={`rounded-lg border px-3 py-1.5 ${onlyMissing ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground'}`}
          >
            Còn thiếu điểm đón ({missingPickups.length})
          </Link>
        </div>
      )}

      {setupMissing && (
        <p className="rounded-lg bg-warning/15 px-4 py-3 text-sm text-foreground">
          Cơ sở dữ liệu chưa có bảng tour ghép (migration 0031). Website đang hiển thị dữ liệu mẫu trong code. Sau khi chạy migration 0031,
          policies 0017 và seed 0024, các tour sẽ hiện ở đây để sửa.
        </p>
      )}

      {!setupMissing && (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-secondary/50 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Tour</th>
                <th className="px-4 py-2.5 font-medium">Khu vực</th>
                <th className="px-4 py-2.5 font-medium">Ngày sắp tới</th>
                <th className="px-4 py-2.5 font-medium">Giá từ</th>
                <th className="px-4 py-2.5 font-medium">Trạng thái</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {shown.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                    {onlyMissing ? 'Mọi tour đã đủ điểm đón, giờ đón và giá.' : 'Chưa có tour nào. Thêm tay, dùng Nhập bằng AI hoặc Nhập JSON hàng loạt.'}
                  </td>
                </tr>
              )}
              {shown.map((tour) => {
                const pickup = pickups?.get(tour.id)
                const upcoming = upcomingDepartures(tour.departures, today)
                const from = tourPriceFrom(upcoming, tour.recurrence, tour.priceOptions)
                return (
                  <tr key={tour.id} className="border-t border-border">
                    <td className="px-4 py-3">
                      <Link href={`/admin/tour-ghep/${tour.id}`} className="font-medium text-foreground hover:text-primary">
                        {tour.name}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {anyTourCode(tour) ? `${anyTourCode(tour)} · ` : ''}
                        {tour.durationDays}N{tour.durationNights}Đ{tour.isFeatured ? ' · Nổi bật' : ''}
                        {tour.internalNote ? ' · Có ghi chú nội bộ' : ''}
                      </p>
                      {pickups && needsPickupWork(pickup) && (
                        <Link href={`/admin/tour-ghep/${tour.id}#diem-don`} className="text-xs text-amber-800 hover:underline">
                          {pickup?.total ? `${pickup.incomplete}/${pickup.total} điểm đón còn thiếu thông tin` : 'Chưa có điểm đón'}
                        </Link>
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{tour.countries.join(', ') || tour.region}</td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {tour.recurrence && <span className="block font-medium text-emerald-700">{recurrenceLabel(tour.recurrence)}</span>}
                      {upcoming.length
                        ? `${upcoming.length} ngày, gần nhất ${formatDate(upcoming[0].departureDate).dmy}`
                        : tour.recurrence
                          ? null
                          : 'Hết lịch'}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{from ? formatMillions(from) : 'Liên hệ'}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_LABEL[tour.status]?.className}`}>
                        {STATUS_LABEL[tour.status]?.label ?? tour.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {tour.status === 'PUBLISHED' && (
                        <a
                          href={`${GROUP_TOUR_PATHS[tour.market]}/${tour.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex text-muted-foreground hover:text-primary"
                          aria-label="Xem trên web"
                        >
                          <ExternalLink className="size-4" />
                        </a>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        Tiêu đề, ảnh bìa và chữ trên hai trang tour ghép sửa ở Nội dung trang → Tour ghép quốc tế / Tour ghép trong nước.
      </p>
    </div>
  )
}
