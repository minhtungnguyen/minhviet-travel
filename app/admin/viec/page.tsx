import type { Metadata } from 'next'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { WorkBoard } from '@/components/admin/work-items/work-board'
import { listLeadAssignees } from '@/app/admin/leads/load'
import { listWorkItems } from '@/app/admin/viec/load'
import type { RawParams } from '@/lib/admin-list/core'
import { parseWorkFilters } from '@/lib/work-items/work-items'

export const metadata: Metadata = { title: 'Lời hứa & việc cần làm | Minh Việt Travel Admin' }
export const dynamic = 'force-dynamic'

export default async function AdminWorkPage({ searchParams }: { searchParams: Promise<RawParams> }) {
  const actor = await resolveActor()
  if (!hasPermission(actor, 'forms.submission.read')) return <AdminUnauthorized />
  const [params, work, { assignees, names }] = await Promise.all([searchParams, listWorkItems(), listLeadAssignees()])
  return (
    <WorkBoard
      items={work?.items ?? null}
      truncated={work?.truncated ?? false}
      filters={parseWorkFilters(params)}
      me={actor.userId}
      canAssign={hasPermission(actor, 'forms.submission.assign')}
      assignees={assignees}
      names={names}
      now={new Date()}
    />
  )
}
