import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { SupplierService } from '@/lib/suppliers/service'
import { SupplierDocService } from '@/lib/suppliers/documents/service'
import { supplierDocContext } from '@/lib/suppliers/documents/wire'
import { supplierLabel } from '@/lib/suppliers/schema'
import { vietnamToday } from '@/lib/ai-import/job-model'
import { SupplierProfile } from '@/components/admin/suppliers/supplier-profile'

export const metadata: Metadata = { title: 'Hồ sơ nhà cung cấp | Minh Việt Travel Admin' }
export const dynamic = 'force-dynamic'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function SupplierProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!UUID.test(id)) notFound()
  const actor = await resolveActor()
  if (!SupplierService.canRead(actor)) return <AdminUnauthorized />
  const { service, suppliers, docs: docRepo } = await supplierDocContext()
  const supplier = await suppliers.findById(id)
  if (!supplier) notFound()

  const canDocs = SupplierDocService.canRead(actor)
  const docs = canDocs ? await service.list(actor, id) : []
  const hotels = SupplierDocService.canManage(actor) ? await docRepo.hotelOptions(supplier.websiteId) : []

  return (
    <div className="max-w-6xl space-y-6">
      <div>
        <Link href="/admin/nha-cung-cap" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Nhà cung cấp
        </Link>
        <h1 className="mt-2 font-display text-2xl font-bold text-foreground">{supplierLabel(supplier)}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Hồ sơ làm việc nội bộ: bảng giá TA, chính sách, hợp đồng, link ảnh Google Drive, khuyến mại. Không bao giờ hiện ra website.
        </p>
      </div>
      {!canDocs ? (
        <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">Bạn xem được danh sách nhà cung cấp nhưng chưa được giao quyền xem hồ sơ tài liệu.</p>
      ) : docs === null ? (
        <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">
          Hồ sơ nhà cung cấp chưa bật: cần chạy SQL 0054 trên database (chờ chủ dự án duyệt).
        </p>
      ) : (
        <SupplierProfile
          supplier={supplier}
          docs={docs}
          hotels={hotels}
          today={vietnamToday()}
          canManage={SupplierDocService.canManage(actor)}
          canReadLocked={SupplierDocService.canReadLocked(actor)}
        />
      )}
    </div>
  )
}
