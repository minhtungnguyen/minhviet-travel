import type { Metadata } from 'next'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { GroupTourImport } from '@/components/admin/group-tours/group-tour-import'
import { loadGroupTourAdmin, isMissingTable } from '@/app/admin/tour-ghep/load'
import { toImportFile } from '@/lib/group-tours/import-format'
import type { GroupTour } from '@/modules/group-tours/schemas/group-tour.schema'

export const metadata: Metadata = { title: 'Nhập tour ghép | Minh Việt Travel Admin' }

export default async function ImportGroupToursPage() {
  const actor = await resolveActor()
  if (!hasPermission(actor, 'group_tour.manage')) return <AdminUnauthorized />
  const { service, websiteId } = await loadGroupTourAdmin()
  if (!websiteId) return <p className="text-sm text-muted-foreground">Chưa có website nào.</p>
  let tours: GroupTour[] = []
  let setupMissing = false
  try {
    tours = await service.listForAdmin(actor, websiteId)
  } catch (error) {
    if (!isMissingTable(error)) throw error
    setupMissing = true
  }
  return <GroupTourImport websiteId={websiteId} setupMissing={setupMissing} exportJson={JSON.stringify(toImportFile(tours), null, 2)} />
}
