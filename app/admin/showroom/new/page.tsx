import type { Metadata } from 'next'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { ShowroomItemForm } from '@/components/admin/showroom/showroom-item-form'
import { loadHotelSupplierPicks, loadShowroomAdmin } from '@/app/admin/showroom/load'
import type { ShowroomKind } from '@/modules/showroom/schemas/showroom.schema'

export const metadata: Metadata = { title: 'Thêm mục showroom | Minh Việt Travel Admin' }

export default async function NewShowroomItemPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const params = await searchParams
  const kind: ShowroomKind = params.kind === 'HOTEL' ? 'HOTEL' : 'CRUISE'
  const actor = await resolveActor()
  if (!hasPermission(actor, 'showroom.manage')) return <AdminUnauthorized />
  const { service, websiteId } = await loadShowroomAdmin()
  if (!websiteId) return <p className="text-sm text-muted-foreground">Chưa có website nào.</p>
  const [{ areas }, picks] = await Promise.all([
    service.listForAdmin(actor, websiteId, kind),
    kind === 'HOTEL' ? loadHotelSupplierPicks(actor, websiteId) : Promise.resolve({ canPickSupplier: false, suppliers: [] }),
  ])
  return (
    <ShowroomItemForm
      websiteId={websiteId}
      kind={kind}
      areas={areas}
      canPublish={hasPermission(actor, 'showroom.publish')}
      suppliers={picks.suppliers}
      canPickSupplier={picks.canPickSupplier}
    />
  )
}
