import type { Metadata } from 'next'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { GroupTourForm } from '@/components/admin/group-tours/group-tour-form'
import { loadGroupTourAdmin } from '@/app/admin/tour-ghep/load'

export const metadata: Metadata = { title: 'Sửa tour ghép | Minh Việt Travel Admin' }

export default async function EditGroupTourPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const actor = await resolveActor()
  if (!hasPermission(actor, 'group_tour.read')) return <AdminUnauthorized />
  const { service } = await loadGroupTourAdmin()
  const tour = await service.getForAdmin(actor, id)
  return (
    <GroupTourForm
      websiteId={tour.websiteId}
      market={tour.market}
      tour={tour}
      canManage={hasPermission(actor, 'group_tour.manage')}
      canPublish={hasPermission(actor, 'group_tour.publish')}
    />
  )
}
