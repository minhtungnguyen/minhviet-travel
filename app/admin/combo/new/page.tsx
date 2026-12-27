import type { Metadata } from 'next'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { loadComboAdmin, loadSupplierPicks } from '@/app/admin/combo/load'
import { ComboForm } from '@/components/admin/scheduled-combos/combo-form'

export const metadata: Metadata = { title: 'Thêm combo | Minh Việt Travel Admin' }

export default async function NewComboPage() {
  const actor = await resolveActor()
  if (!hasPermission(actor, 'combo.manage')) return <AdminUnauthorized />
  const { websiteId, ready } = await loadComboAdmin()
  if (!websiteId || !ready) return <p className="text-sm text-muted-foreground">Cơ sở dữ liệu chưa có bảng combo (migration 0057).</p>
  return <ComboForm suppliers={await loadSupplierPicks(actor, websiteId)} canEdit canPublish={hasPermission(actor, 'combo.publish')} />
}
