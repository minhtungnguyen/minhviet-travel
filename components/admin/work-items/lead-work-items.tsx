import { ClipboardCheck } from 'lucide-react'
import { AddWorkItem, type WorkFormContext } from '@/components/admin/work-items/work-item-form'
import { WorkItemRow } from '@/components/admin/work-items/work-item-row'
import type { AssigneeNames } from '@/lib/leads/admin-leads'
import { workDue, type WorkItem } from '@/lib/work-items/work-items'

/** Promises and tasks of one lead, on its card in Yêu cầu tư vấn. */
export function LeadWorkItems({ lead, items, names, now, ...form }: WorkFormContext & { lead: { id: string; name: string }; items: WorkItem[]; names: AssigneeNames; now: Date }) {
  const open = items.filter((i) => i.status === 'open')
  const closed = items.filter((i) => i.status !== 'open')
  const row = (item: WorkItem) => <WorkItemRow key={item.id} item={item} due={workDue(item, now)} names={names} inLead {...form} />
  return (
    <div className="mt-3 space-y-2 rounded-lg bg-secondary/30 p-3">
      <p className="flex items-center gap-2 text-sm font-semibold">
        <ClipboardCheck className="size-4 text-mv-journey-blue" aria-hidden /> Lời hứa, việc cần làm {open.length > 0 && `(${open.length})`}
      </p>
      {open.length > 0 && <ul className="space-y-2">{open.map(row)}</ul>}
      <AddWorkItem small lead={lead} {...form} />
      {closed.length > 0 && (
        <details>
          <summary className="cursor-pointer text-xs font-semibold text-mv-journey-blue">Đã xong hoặc đã bỏ ({closed.length})</summary>
          <ul className="mt-2 space-y-2">{closed.map(row)}</ul>
        </details>
      )}
    </div>
  )
}
