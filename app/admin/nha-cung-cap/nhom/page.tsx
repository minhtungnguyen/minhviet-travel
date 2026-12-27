import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { loadGroupTourAdmin } from '@/app/admin/tour-ghep/load'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { SupplierRepository } from '@/lib/suppliers/repository'
import { SupplierGroupManager } from '@/components/admin/suppliers/supplier-group-manager'

export const metadata: Metadata = { title: 'Nhóm nhà cung cấp | Minh Việt Travel Admin' }

export default async function SupplierGroupsPage() {
  const actor = await resolveActor()
  if (!hasPermission(actor, 'supplier.manage')) return <AdminUnauthorized />
  const { websiteId } = await loadGroupTourAdmin()
  const repository = new SupplierRepository(await getServerSupabaseClient())
  const categories = websiteId ? await repository.listCategories(websiteId) : null
  const suppliers = websiteId && categories ? ((await repository.list(websiteId)) ?? []) : []
  const usage = Object.fromEntries((categories ?? []).map((c) => [c.key, suppliers.filter((s) => s.serviceTypes.includes(c.key)).length]))
  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <Link href="/admin/nha-cung-cap" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Nhà cung cấp
        </Link>
        <h1 className="mt-2 font-display text-2xl font-bold text-foreground">Nhóm nhà cung cấp</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Một nhà cung cấp thuộc được nhiều nhóm. Đổi tên ở đây là đổi ở mọi hồ sơ. Nhóm không xóa, chỉ ẩn để không hiện khi chọn.
        </p>
      </div>
      {websiteId && categories ? (
        <SupplierGroupManager websiteId={websiteId} categories={categories} usage={usage} />
      ) : (
        <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">Danh sách nhóm chưa bật: cần chạy SQL 0065 trên database (chờ chủ dự án duyệt).</p>
      )}
    </div>
  )
}
