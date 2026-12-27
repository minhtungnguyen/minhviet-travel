import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { PickupCatalogueManager } from '@/components/admin/group-tour-pickups/catalogue-manager'
import { PickupRepository } from '@/lib/group-tour-pickups/repository'
import { loadGroupTourAdmin } from '@/app/admin/tour-ghep/load'

export const metadata: Metadata = { title: 'Danh mục điểm đón | Minh Việt Travel Admin' }

export default async function PickupCataloguePage() {
  const actor = await resolveActor()
  if (!hasPermission(actor, 'group_tour.read')) return <AdminUnauthorized />
  const { websiteId } = await loadGroupTourAdmin()
  const repository = new PickupRepository(await getServerSupabaseClient())
  const catalogue = websiteId ? await repository.catalogue(websiteId) : null
  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <Link href="/admin/tour-ghep" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Danh sách tour ghép
        </Link>
        <h1 className="mt-2 font-display text-2xl font-bold text-foreground">Danh mục điểm đón</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Khu vực và địa điểm đón dùng chung cho mọi tour ghép. Sửa địa chỉ ở đây một lần, mọi tour dùng địa điểm đó đổi theo. Địa điểm không xóa, chỉ bỏ
          chọn &quot;Đang dùng&quot; để ẩn khỏi danh sách chọn.
        </p>
      </div>
      {!websiteId || !catalogue ? (
        <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">Danh mục điểm đón chưa bật: cần chạy migration 0062 trên database (chờ chủ dự án duyệt).</p>
      ) : (
        <PickupCatalogueManager
          websiteId={websiteId}
          areas={catalogue.areas}
          places={catalogue.places}
          usage={await repository.usage(websiteId)}
          canManage={hasPermission(actor, 'group_tour.manage')}
        />
      )}
    </div>
  )
}
