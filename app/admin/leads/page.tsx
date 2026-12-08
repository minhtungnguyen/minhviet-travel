import type { Metadata } from 'next'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { LeadsView } from '@/components/admin/leads/leads-view'
import { listAdminLeads, listLeadAssignees } from '@/app/admin/leads/load'
import { parseAssigneeFilter, parseLeadTab } from '@/lib/leads/admin-leads'

export const metadata: Metadata = { title: 'Yêu cầu tư vấn | Minh Việt Travel Admin' }
export const dynamic = 'force-dynamic'

type Search = { giai_doan?: string; chua_doc?: string; q?: string; phu_trach?: string }

export default async function AdminLeadsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const actor = await resolveActor()
  if (!hasPermission(actor, 'forms.submission.read')) return <AdminUnauthorized />
  const sp = await searchParams
  // RLS (policies/0022) already narrows the rows to what this person may see.
  const [{ leads, truncated }, { assignees, names }] = await Promise.all([listAdminLeads(), listLeadAssignees()])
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
    />
  )
}
