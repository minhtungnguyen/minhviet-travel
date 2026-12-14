import type { Metadata } from 'next'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { loadGroupTourAdmin } from '@/app/admin/tour-ghep/load'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { SupplierRepository } from '@/lib/suppliers/repository'
import { SupplierService } from '@/lib/suppliers/service'
import { SupplierManager } from '@/components/admin/suppliers/supplier-manager'

export const metadata: Metadata = { title: 'Nhà cung cấp | Minh Việt Travel Admin' }

export default async function SuppliersPage() {
  const actor = await resolveActor()
  if (!SupplierService.canRead(actor)) return <AdminUnauthorized />
  const { websiteId } = await loadGroupTourAdmin()
  const client = await getServerSupabaseClient()
  const suppliers = websiteId ? await new SupplierService(new SupplierRepository(client), recordAuditLog).list(actor, websiteId) : null

  return (
    <div className="max-w-6xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">Nhà cung cấp</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Danh sách nội bộ, không bao giờ hiện ra website. Ký hiệu (vd DSV) dùng để tạo mã tour nội bộ như DSV_TQ_001. Ký hiệu không được trùng, và
          không đổi được nữa khi đã có tour mang mã đó. Nhà cung cấp không xóa, chỉ chuyển sang &quot;Ngừng dùng&quot;.
        </p>
      </div>
      {!websiteId || suppliers === null ? (
        <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
          Danh sách nhà cung cấp chưa bật: cần chạy migration 0052 trên database (chờ chủ dự án duyệt).
        </p>
      ) : (
        <SupplierManager websiteId={websiteId} suppliers={suppliers} canManage={hasPermission(actor, 'supplier.manage')} />
      )}
    </div>
  )
}
