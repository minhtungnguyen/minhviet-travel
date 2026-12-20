import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Plus, Sparkles } from 'lucide-react'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { ShowroomAreaForm } from '@/components/admin/showroom/showroom-area-form'
import { ShowroomAreaList } from '@/components/admin/showroom/showroom-area-editor'
import { loadHotelSupplierPicks, loadShowroomAdmin, isMissingTable } from '@/app/admin/showroom/load'
import { ShowroomAdminStatsCards } from '@/components/admin/showroom/showroom-admin-stats'
import { ShowroomAdminFilterBar } from '@/components/admin/showroom/showroom-admin-filters'
import { ShowroomAdminTable } from '@/components/admin/showroom/showroom-admin-table'
import { pageCount, parseShowroomAdminFilters, showroomAdminHref } from '@/lib/showroom/admin-filters'
import { SHOWROOM_CONFIG } from '@/lib/showroom/showroom-config'
import type { ShowroomArea, ShowroomKind } from '@/modules/showroom/schemas/showroom.schema'

export const metadata: Metadata = { title: 'Du thuyền & Khách sạn | Minh Việt Travel Admin' }

export default async function AdminShowroomPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams
  const filters = parseShowroomAdminFilters(params)
  const kind: ShowroomKind = filters.kind
  const config = SHOWROOM_CONFIG[kind]
  const actor = await resolveActor()
  if (!hasPermission(actor, 'showroom.read')) return <AdminUnauthorized />

  const websiteIdParam = typeof params.websiteId === 'string' ? params.websiteId : undefined
  const { service, websiteId } = await loadShowroomAdmin(websiteIdParam)
  let data: Awaited<ReturnType<typeof service.listAdminPage>> | null = null
  let setupMissing = false
  if (websiteId) {
    try {
      data = await service.listAdminPage(actor, websiteId, filters)
    } catch (error) {
      if (!isMissingTable(error)) throw error
      setupMissing = true
    }
  }
  // A page number past the end (after a filter or a delete) jumps to the last page.
  if (data && data.rows.length === 0 && data.total > 0 && filters.page > 1) {
    redirect(showroomAdminHref(filters, { page: pageCount(data.total) }))
  }
  const areas: ShowroomArea[] = data?.areas ?? []
  const canManage = hasPermission(actor, 'showroom.manage')
  const supplierPicks = kind === 'HOTEL' && websiteId ? await loadHotelSupplierPicks(actor, websiteId) : { canPickSupplier: false, suppliers: [] }
  const suppliers = supplierPicks.canPickSupplier ? supplierPicks.suppliers.map((s) => ({ id: s.id, code: s.code, name: s.name })) : null
  const supplierCodes = suppliers ? new Map(suppliers.map((s) => [s.id, s.code])) : null
  const noun = kind === 'HOTEL' ? 'khách sạn' : 'du thuyền'

  return (
    <div className="max-w-7xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">Du thuyền &amp; Khách sạn</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Mỗi mục là một trang trưng bày trên website, không có giá. Chọn &quot;Đang hiển thị&quot; là khách thấy ngay.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {kind === 'HOTEL' && !setupMissing && (hasPermission(actor, 'ai_import.run') || hasPermission(actor, 'ai_import.approve')) && (
            <Link
              href="/admin/nhap-ai?loai=hotel"
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-background px-4 text-sm font-semibold text-foreground hover:border-primary"
            >
              <Sparkles className="size-4 text-mv-journey-blue" /> Nhập bằng AI
            </Link>
          )}
          {canManage && !setupMissing && (
            <Link
              href={`/admin/showroom/new?kind=${kind}`}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-deep"
            >
              <Plus className="size-4" /> Thêm {config.noun}
            </Link>
          )}
        </div>
      </div>

      <div className="inline-flex rounded-full bg-secondary p-1 text-sm">
        {(['CRUISE', 'HOTEL'] as const).map((k) => (
          <Link
            key={k}
            href={`/admin/showroom?kind=${k}`}
            aria-current={k === kind ? 'page' : undefined}
            className={`rounded-full px-4 py-1.5 font-medium ${k === kind ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground'}`}
          >
            {SHOWROOM_CONFIG[k].label}
            {data && <span className="ml-1.5 font-semibold text-primary">{data.counts[k]}</span>}
          </Link>
        ))}
      </div>

      {setupMissing && (
        <p className="rounded-lg bg-warning/15 px-4 py-3 text-sm text-foreground">
          Cơ sở dữ liệu chưa có bảng showroom (migration 0022). Website đang hiển thị dữ liệu mẫu trong code. Sau khi chạy
          migration và seed 0014, các mục sẽ hiện ở đây để sửa.
        </p>
      )}

      {data && (
        <>
          <ShowroomAdminStatsCards filters={filters} stats={data.stats} noun={noun} />
          <ShowroomAdminFilterBar
            key={kind}
            filters={filters}
            areas={areas.map((area) => ({ slug: area.slug, name: area.name }))}
            suppliers={suppliers}
          />
          <ShowroomAdminTable
            filters={filters}
            rows={data.rows}
            total={data.total}
            areas={areas}
            supplierCodes={supplierCodes}
            basePath={config.basePath}
            noun={noun}
          />
        </>
      )}

      {!setupMissing && websiteId && (
        <div className="rounded-xl border border-border bg-card p-5">
          <h2 className="font-display text-base font-semibold text-foreground">Khu vực {config.label.toLowerCase()}</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {kind === 'CRUISE'
              ? 'Vịnh hoặc tuyến sông tàu chạy, chia hai nhóm "Biển & vịnh" và "Sông". Vùng biển chưa có tàu sẽ không hiện trên web; tuyến sông chưa có tàu vẫn hiện thẻ "Đang cập nhật tàu" kèm nút nhận tư vấn.'
              : 'Điểm đến, gộp theo vùng (Miền Bắc, Miền Trung, Miền Nam). Khu vực chưa có mục nào sẽ không hiện trên web.'}{' '}
            {canManage && 'Bấm vào một khu vực để sửa tên, nhóm, giới thiệu và ảnh bìa.'}
          </p>
          <ShowroomAreaList areas={areas} websiteId={websiteId} kind={kind} canManage={canManage} />
          {canManage && <ShowroomAreaForm websiteId={websiteId} kind={kind} nextPosition={areas.length + 1} />}
        </div>
      )}
    </div>
  )
}
