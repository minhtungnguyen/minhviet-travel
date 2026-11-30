import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { PartnerForm } from '@/components/admin/partners/partner-form'
import { getAdminPartner } from '@/app/admin/doi-tac/load'

export const metadata: Metadata = { title: 'Sửa đối tác | Minh Việt Travel Admin' }
export const dynamic = 'force-dynamic'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function AdminPartnerEdit({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const actor = await resolveActor()
  if (!hasPermission(actor, 'cms.partner.read')) return <AdminUnauthorized />
  const canManage = hasPermission(actor, 'cms.partner.manage')
  if (id === 'moi') return canManage ? <PartnerForm initial={null} canManage /> : <AdminUnauthorized />
  if (!UUID.test(id)) notFound()
  const partner = await getAdminPartner(id)
  if (!partner) notFound()
  return <PartnerForm initial={partner} canManage={canManage} />
}
