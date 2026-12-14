import type { Metadata } from 'next'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { GroupTourForm } from '@/components/admin/group-tours/group-tour-form'
import { loadGroupTourAdmin, loadTourFormExtras } from '@/app/admin/tour-ghep/load'

export const metadata: Metadata = { title: 'Thêm tour ghép | Minh Việt Travel Admin' }

export default async function NewGroupTourPage({ searchParams }: { searchParams: Promise<{ market?: string }> }) {
  const { market } = await searchParams
  const actor = await resolveActor()
  if (!hasPermission(actor, 'group_tour.manage')) return <AdminUnauthorized />
  const { websiteId } = await loadGroupTourAdmin()
  if (!websiteId) return <p className="text-sm text-muted-foreground">Chưa có website nào.</p>
  const extras = await loadTourFormExtras(actor, websiteId)
  return (
    <GroupTourForm
      websiteId={websiteId}
      market={market === 'DOMESTIC' ? 'DOMESTIC' : 'INTERNATIONAL'}
      canPublish={hasPermission(actor, 'group_tour.publish')}
      {...extras}
    />
  )
}
