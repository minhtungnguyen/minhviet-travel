import type { Metadata } from 'next'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { CustomersView } from '@/components/admin/customers/customers-view'
import { loadCustomers } from '@/app/admin/khach-hang/load'
import { loadPipelineConfig } from '@/app/admin/leads/load'
import { parseCustomerTab } from '@/lib/crm/customers'

export const metadata: Metadata = { title: 'Hồ sơ khách hàng | Minh Việt Travel Admin' }
export const dynamic = 'force-dynamic'

export default async function AdminCustomersPage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string }> }) {
  const actor = await resolveActor()
  if (!hasPermission(actor, 'forms.submission.read')) return <AdminUnauthorized />
  const sp = await searchParams
  // RLS (policies/0027) narrows the records to the customers this person may see.
  const [data, pipeline] = await Promise.all([loadCustomers(), loadPipelineConfig()])
  return <CustomersView {...data} tab={parseCustomerTab(sp.tab)} q={(sp.q ?? '').slice(0, 100)} labels={pipeline.labels} />
}
