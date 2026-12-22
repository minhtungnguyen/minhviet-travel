import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AppError } from '@/shared/errors/app-error'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { loadComboAdmin } from '@/app/admin/combo/load'
import { ImportReview } from '@/components/admin/scheduled-combos/import-review'

export const metadata: Metadata = { title: 'Duyệt giá và lịch | Minh Việt Travel Admin' }

export default async function ComboImportPage({ params }: { params: Promise<{ id: string; importId: string }> }) {
  const { id, importId } = await params
  const actor = await resolveActor()
  if (!hasPermission(actor, 'combo.read')) return <AdminUnauthorized />
  const { service, ready } = await loadComboAdmin()
  if (!ready) notFound()
  const [combo, data] = await Promise.all([service.get(actor, id), service.getImport(actor, id, importId)]).catch((error) => {
    if (error instanceof AppError && error.code === 'NOT_FOUND') notFound()
    throw error
  })
  const canApprove = hasPermission(actor, 'combo.publish') || (hasPermission(actor, 'combo.manage') && combo.status !== 'PUBLISHED')
  return <ImportReview combo={combo} data={data} canApprove={canApprove} />
}
