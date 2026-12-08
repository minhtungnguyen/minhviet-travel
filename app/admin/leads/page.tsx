import type { Metadata } from 'next'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { LeadsView } from '@/components/admin/leads/leads-view'
import { listAdminLeads, listDealValues, listLeadAssignees, listLeadInteractions, loadPipelineConfig } from '@/app/admin/leads/load'
import { listAccountOptions } from '@/app/admin/khach-hang/load'
import { parseAssigneeFilter, parseLeadTab, parseSourceFilter } from '@/lib/leads/admin-leads'

export const metadata: Metadata = { title: 'Yêu cầu tư vấn | Minh Việt Travel Admin' }
export const dynamic = 'force-dynamic'

type Search = { giai_doan?: string; chua_doc?: string; q?: string; phu_trach?: string; qua_han?: string; nguon?: string; dong_y?: string }

export default async function AdminLeadsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const actor = await resolveActor()
  if (!hasPermission(actor, 'forms.submission.read')) return <AdminUnauthorized />
  const sp = await searchParams
  // RLS (policies/0022) already narrows the rows to what this person may see.
  const [{ leads, truncated }, { assignees, names }, pipeline] = await Promise.all([listAdminLeads(), listLeadAssignees(), loadPipelineConfig()])
  // Deal values: CEO, sales managers, system admins only (policies/0026 also enforces it).
  const canSeeValue = hasPermission(actor, 'sales.deal_value.manage')
  const ids = leads.map((l) => l.id)
  const [interactions, values, accountOptions] = await Promise.all([listLeadInteractions(ids), canSeeValue ? listDealValues(ids) : Promise.resolve({}), listAccountOptions()])
  // Company controls only once migration 0042 is on (the lead rows then carry contact_id).
  const customersReady = leads.some((l) => l.contactId) || accountOptions.length > 0
  return (
    <LeadsView
      leads={leads}
      truncated={truncated}
      tab={parseLeadTab(sp.giai_doan)}
      unreadOnly={sp.chua_doc === '1'}
      q={(sp.q ?? '').slice(0, 100)}
      assignee={parseAssigneeFilter(sp.phu_trach)}
      me={actor.userId}
      assignees={assignees}
      names={names}
      canAssign={hasPermission(actor, 'forms.submission.assign')}
      overdueOnly={sp.qua_han === '1'}
      source={parseSourceFilter(sp.nguon)}
      consentOnly={sp.dong_y === '1'}
      interactions={interactions}
      pipeline={pipeline}
      canSeeValue={canSeeValue}
      values={values}
      accountOptions={accountOptions}
      customersReady={customersReady}
    />
  )
}
