import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AppError } from '@/shared/errors/app-error'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { loadComboAdmin, loadSupplierPicks } from '@/app/admin/combo/load'
import { ComboForm } from '@/components/admin/scheduled-combos/combo-form'
import { DepartureTable } from '@/components/admin/scheduled-combos/departure-table'
import { SheetPanel } from '@/components/admin/scheduled-combos/sheet-panel'
import { ImportPanel } from '@/components/admin/scheduled-combos/import-panel'

export const metadata: Metadata = { title: 'Sửa combo | Minh Việt Travel Admin' }

export default async function EditComboPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const actor = await resolveActor()
  if (!hasPermission(actor, 'combo.read')) return <AdminUnauthorized />
  const { service, ready } = await loadComboAdmin()
  if (!ready) notFound()
  const combo = await service.get(actor, id).catch((error) => {
    if (error instanceof AppError && error.code === 'NOT_FOUND') notFound()
    throw error
  })
  const canPublish = hasPermission(actor, 'combo.publish')
  const canManage = hasPermission(actor, 'combo.manage')
  const canEdit = canManage && (combo.status !== 'PUBLISHED' || canPublish)
  const [suppliers, imports, sheet] = await Promise.all([loadSupplierPicks(actor, combo.websiteId), service.imports(actor, id), service.sheetSettings(actor, id)])

  return (
    <div className="max-w-6xl space-y-6">
      <ComboForm key={combo.id} combo={combo} suppliers={suppliers} canEdit={canEdit} canPublish={canPublish}>
        {sheet && <SheetPanel comboId={combo.id} settings={sheet} waitingId={imports.find((i) => i.status === 'PENDING' && i.fromSheet)?.id} canEdit={canEdit && canPublish} canRead={canEdit} />}
        <ImportPanel comboId={combo.id} imports={imports} canUpload={canManage} seatsCheckedAt={combo.seatsCheckedAt} />
        <DepartureTable combo={combo} canEdit={canEdit} />
      </ComboForm>
    </div>
  )
}
