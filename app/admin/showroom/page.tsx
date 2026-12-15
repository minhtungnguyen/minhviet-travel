import type { Metadata } from 'next'
import Link from 'next/link'
import { ExternalLink, Plus, Sparkles } from 'lucide-react'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { ShowroomAreaForm } from '@/components/admin/showroom/showroom-area-form'
import { ShowroomAreaList } from '@/components/admin/showroom/showroom-area-editor'
import { loadShowroomAdmin, isMissingTable } from '@/app/admin/showroom/load'
import { SHOWROOM_CONFIG } from '@/lib/showroom/showroom-config'
import type { ShowroomArea, ShowroomItem, ShowroomKind } from '@/modules/showroom/schemas/showroom.schema'

export const metadata: Metadata = { title: 'Du thuyền & Khách sạn | Minh Việt Travel Admin' }

const STATUS_LABEL: Record<string, { label: string; className: string }> = {
  PUBLISHED: { label: 'Đang hiển thị', className: 'bg-success/15 text-success' },
  DRAFT: { label: 'Nháp', className: 'bg-secondary text-secondary-foreground' },
  ARCHIVED: { label: 'Đã ẩn', className: 'bg-muted text-muted-foreground' },
}

export default async function AdminShowroomPage({ searchParams }: { searchParams: Promise<{ kind?: string; websiteId?: string }> }) {
  const params = await searchParams
  const kind: ShowroomKind = params.kind === 'HOTEL' ? 'HOTEL' : 'CRUISE'
  const config = SHOWROOM_CONFIG[kind]
  const actor = await resolveActor()
  if (!hasPermission(actor, 'showroom.read')) return <AdminUnauthorized />

  const { service, websiteId } = await loadShowroomAdmin(params.websiteId)
  let items: ShowroomItem[] = []
  let areas: ShowroomArea[] = []
  let setupMissing = false
  if (websiteId) {
    try {
      ;({ items, areas } = await service.listForAdmin(actor, websiteId, kind))
    } catch (error) {
      if (!isMissingTable(error)) throw error
      setupMissing = true
    }
  }
  const canManage = hasPermission(actor, 'showroom.manage')
  const areaName = new Map(areas.map((area) => [area.id, area.name]))

  return (
    <div className="max-w-5xl space-y-6">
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
            className={`rounded-full px-4 py-1.5 font-medium ${k === kind ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground'}`}
          >
            {SHOWROOM_CONFIG[k].label}
          </Link>
        ))}
      </div>

      {setupMissing && (
        <p className="rounded-lg bg-warning/15 px-4 py-3 text-sm text-foreground">
          Cơ sở dữ liệu chưa có bảng showroom (migration 0022). Website đang hiển thị dữ liệu mẫu trong code. Sau khi chạy
          migration và seed 0014, các mục sẽ hiện ở đây để sửa.
        </p>
      )}

      {!setupMissing && (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-secondary/50 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Tên</th>
                <th className="px-4 py-2.5 font-medium">Khu vực</th>
                <th className="px-4 py-2.5 font-medium">Trạng thái</th>
                <th className="px-4 py-2.5 font-medium">Cần xác nhận</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {items.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">Chưa có {config.noun} nào.</td>
                </tr>
              )}
              {items.map((item) => (
                <tr key={item.id} className="border-t border-border">
                  <td className="px-4 py-3">
                    <Link href={`/admin/showroom/${item.id}`} className="font-medium text-foreground hover:text-primary">{item.name}</Link>
                    <p className="text-xs text-muted-foreground">/{config.basePath.slice(1)}/{item.slug}</p>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{areaName.get(item.areaId) ?? '—'}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_LABEL[item.status]?.className}`}>
                      {STATUS_LABEL[item.status]?.label ?? item.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">{item.verificationNote ? 'Có ghi chú' : ''}</td>
                  <td className="px-4 py-3 text-right">
                    {item.status === 'PUBLISHED' && (
                      <a href={`${config.basePath}/${item.slug}`} target="_blank" rel="noopener noreferrer" className="inline-flex text-muted-foreground hover:text-primary" aria-label="Xem trên web">
                        <ExternalLink className="size-4" />
                      </a>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
