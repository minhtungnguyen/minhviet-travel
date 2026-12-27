import type { ReactNode } from 'react'
import { AlertTriangle } from 'lucide-react'
import type { DuplicateHit } from '@/app/admin/leads/load'
import { formatLeadTime, isSalesStage, type SalesStage } from '@/lib/leads/admin-leads'

type Props = {
  duplicates: DuplicateHit[]
  stageLabels: Record<SalesStage, string>
  /** Button beside a customer this person may open. */
  action?: (d: DuplicateHit) => ReactNode
  children: ReactNode
}

/** "Khách này đã có trong hệ thống": who handles them, and nothing else about a customer this person may not open. */
export function DuplicateList({ duplicates, stageLabels, action, children }: Props) {
  return (
    <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
      <p className="flex items-start gap-2 font-semibold">
        <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden /> {duplicates.every((d) => d.match === 'email') ? 'Email này' : 'Số này'} đã có trong hệ thống
      </p>
      <ul className="mt-2 space-y-2">
        {duplicates.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span>
              Khách gửi lúc {formatLeadTime(d.submittedAt)} · {isSalesStage(d.stage) ? stageLabels[d.stage] : d.stage} · {d.assigneeName ? `${d.assigneeName} đang phụ trách` : 'chưa giao ai'}
              {!d.canOpen && '. Anh/chị không xem được khách này, hãy báo người phụ trách hoặc quản lý.'}
            </span>
            {d.canOpen && action?.(d)}
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-2">{children}</div>
    </div>
  )
}
