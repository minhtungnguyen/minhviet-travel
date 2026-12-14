import type { Metadata } from 'next'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { GroupTourForm } from '@/components/admin/group-tours/group-tour-form'
import { CostPanel } from '@/components/admin/group-tours/cost-panel'
import { loadGroupTourAdmin, loadTourCosts, loadTourFormExtras } from '@/app/admin/tour-ghep/load'

export const metadata: Metadata = { title: 'Sửa tour ghép | Minh Việt Travel Admin' }

export default async function EditGroupTourPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const actor = await resolveActor()
  if (!hasPermission(actor, 'group_tour.read')) return <AdminUnauthorized />
  const { service } = await loadGroupTourAdmin()
  const tour = await service.getForAdmin(actor, id)
  const extras = await loadTourFormExtras(actor, tour.websiteId)
  const costs = await loadTourCosts(actor, tour.id)
  const form = (
    <GroupTourForm
      websiteId={tour.websiteId}
      market={tour.market}
      tour={tour}
      canManage={hasPermission(actor, 'group_tour.manage')}
      canPublish={hasPermission(actor, 'group_tour.publish')}
      {...extras}
    />
  )
  if (!costs) return form
  return (
    <div className="space-y-6">
      {form}
      <CostPanel
        websiteId={tour.websiteId}
        tourId={tour.id}
        costs={costs.rows}
        canUpdate={costs.canUpdate}
        basePrice={tour.recurrence?.priceAdult ?? tour.priceOptions[0]?.priceAdult}
        departures={tour.departures.filter((d) => d.id).map((d) => ({ id: d.id as string, departureDate: d.departureDate, priceAdult: d.priceAdult }))}
      />
    </div>
  )
}
