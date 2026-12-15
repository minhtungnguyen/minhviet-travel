import type { Metadata } from 'next'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { ShowroomItemForm } from '@/components/admin/showroom/showroom-item-form'
import { loadHotelSupplierPicks, loadShowroomAdmin } from '@/app/admin/showroom/load'

export const metadata: Metadata = { title: 'Sửa mục showroom | Minh Việt Travel Admin' }

export default async function EditShowroomItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const actor = await resolveActor()
  if (!hasPermission(actor, 'showroom.read')) return <AdminUnauthorized />
  const { service } = await loadShowroomAdmin()
  const item = await service.getForAdmin(actor, id)
  const [{ areas }, picks] = await Promise.all([
    service.listForAdmin(actor, item.websiteId, item.kind),
    item.kind === 'HOTEL' ? loadHotelSupplierPicks(actor, item.websiteId) : Promise.resolve({ canPickSupplier: false, suppliers: [] }),
  ])
  return (
    <ShowroomItemForm
      websiteId={item.websiteId}
      kind={item.kind}
      areas={areas}
      item={item}
      canManage={hasPermission(actor, 'showroom.manage')}
      canPublish={hasPermission(actor, 'showroom.publish')}
      suppliers={picks.suppliers}
      canPickSupplier={picks.canPickSupplier}
    />
  )
}
