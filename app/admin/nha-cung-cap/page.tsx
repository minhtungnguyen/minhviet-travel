import type { Metadata } from 'next'
import Link from 'next/link'
import { Armchair, CalendarClock } from 'lucide-react'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { loadGroupTourAdmin } from '@/app/admin/tour-ghep/load'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { SeatRequestStore } from '@/lib/seat-requests/store'
import { SupplierRepository } from '@/lib/suppliers/repository'
import { SupplierService } from '@/lib/suppliers/service'
import { SupplierManager } from '@/components/admin/suppliers/supplier-manager'
import { SupplierDocRepository } from '@/lib/suppliers/documents/repository'
import { SupplierDocService } from '@/lib/suppliers/documents/service'
import { ProductLinkService } from '@/lib/suppliers/product-links-service'
import { docReminders } from '@/lib/suppliers/documents/model'
import { describeSupplier } from '@/lib/suppliers/describe'
import { loadSupplierLookups } from '@/lib/suppliers/lookups'
import { vietnamToday } from '@/lib/ai-import/job-model'

export const metadata: Metadata = { title: 'Nhà cung cấp | Minh Việt Travel Admin' }

export default async function SuppliersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams
  const actor = await resolveActor()
  if (!SupplierService.canRead(actor)) return <AdminUnauthorized />
  const { websiteId } = await loadGroupTourAdmin()
  const client = await getServerSupabaseClient()
  const repository = new SupplierRepository(client)
  const lookups = websiteId ? await loadSupplierLookups(client, repository, websiteId) : null
  const suppliers = websiteId ? await new SupplierService(repository, recordAuditLog).list(actor, websiteId) : null
  // "Nhắc việc": rate sheets / contracts / promotions ending soon, only those this person may see (RLS).
  const reminders =
    websiteId && suppliers && SupplierDocService.canRead(actor)
      ? docReminders(await new SupplierDocRepository(client).listDated(websiteId), vietnamToday())
      : []

  // null = no permission, or SQL 0084 has not run.
  const asking = websiteId && hasPermission(actor, 'supplier.read') ? await new SeatRequestStore(client).waiting(websiteId, vietnamToday()) : null

  return (
    <div className="max-w-6xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">Nhà cung cấp</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Danh sách nội bộ dùng chung cho mọi dịch vụ, không bao giờ hiện ra website. Bấm vào tên để mở hồ sơ.
        </p>
        <details className="mt-1 max-w-3xl text-sm text-muted-foreground">
          <summary className="cursor-pointer font-medium text-primary">Quy tắc đặt ký hiệu</summary>
          <p className="mt-1">
            Mỗi nơi trong Admin gọi tên theo một kiểu: <b>KÝ HIỆU · Tên ngắn</b> (vd DSV · Di Sản Việt). Ký hiệu không được trùng, và không đổi được
            nữa khi đã có tour / khách sạn mang mã đó. Nhà cung cấp không xóa, chỉ chuyển sang &quot;Ngừng dùng&quot;.
          </p>
        </details>
        <div className="mt-3 flex flex-wrap gap-2">
          {hasPermission(actor, 'group_tour.cost.read') && (
            <Link href="/admin/nha-cung-cap/nhac-lich" className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-semibold hover:border-primary">
              <CalendarClock className="size-4" aria-hidden /> Nhắc lịch nhà cung cấp
            </Link>
          )}
          {asking && (
            <Link href="/admin/nha-cung-cap/hoi-cho" className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-semibold hover:border-primary">
              <Armchair className="size-4" aria-hidden /> Cần hỏi chỗ
              {asking.length > 0 && <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">{asking.length}</span>}
            </Link>
          )}
        </div>
      </div>
      {!websiteId || !lookups || suppliers === null ? (
        <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
          Danh sách nhà cung cấp chưa bật: cần chạy migration 0052 trên database (chờ chủ dự án duyệt).
        </p>
      ) : (
        <SupplierManager
          websiteId={websiteId}
          suppliers={suppliers.map((s) => describeSupplier(s, lookups))}
          lookups={lookups}
          editId={typeof params.sua === 'string' ? params.sua : undefined}
          canManage={hasPermission(actor, 'supplier.manage')}
          canLinkProducts={ProductLinkService.kinds(actor).length > 0}
          standardReady={repository.standardReady}
          reminders={reminders}
          seesAllProducts={SupplierService.seesAllProducts(actor)}
        />
      )}
    </div>
  )
}
