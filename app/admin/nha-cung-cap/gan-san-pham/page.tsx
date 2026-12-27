import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { ProductLinker } from '@/components/admin/suppliers/product-linker'
import { loadGroupTourAdmin } from '@/app/admin/tour-ghep/load'
import { loadProductLinks } from '@/app/admin/nha-cung-cap/gan-san-pham/load'
import { ProductLinkService } from '@/lib/suppliers/product-links-service'

export const metadata: Metadata = { title: 'Gắn nhà cung cấp cho sản phẩm | Minh Việt Travel Admin' }

export default async function ProductLinksPage() {
  const actor = await resolveActor()
  const kinds = ProductLinkService.kinds(actor)
  if (kinds.length === 0) return <AdminUnauthorized />
  const { websiteId } = await loadGroupTourAdmin()
  const { suppliers, service } = await loadProductLinks()
  const list = websiteId ? await suppliers.list(websiteId) : null
  return (
    <div className="max-w-6xl space-y-6">
      <div>
        <Link href="/admin/nha-cung-cap" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Nhà cung cấp
        </Link>
        <h1 className="mt-2 font-display text-2xl font-bold text-foreground">Gắn nhà cung cấp cho sản phẩm</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Đánh dấu nhiều sản phẩm rồi chọn một nhà cung cấp cho tất cả. Khách không thấy thông tin này trên website.
        </p>
      </div>
      {websiteId && list ? (
        <ProductLinker
          websiteId={websiteId}
          kinds={kinds}
          {...await service.list(actor, websiteId)}
          suppliers={list.map((s) => ({ id: s.id, code: s.code, name: s.shortName || s.fullName, active: s.status === 'ACTIVE', serviceTypes: s.serviceTypes }))}
          canAddSupplier={hasPermission(actor, 'supplier.manage')}
        />
      ) : (
        <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">Danh sách nhà cung cấp chưa bật trên database.</p>
      )}
    </div>
  )
}
