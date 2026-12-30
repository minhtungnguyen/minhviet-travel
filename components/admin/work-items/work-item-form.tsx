'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Plus } from 'lucide-react'
import { createWorkItemAction, updateWorkItemAction } from '@/app/admin/viec/actions'
import type { LeadAssignee } from '@/app/admin/leads/load'
import { toLocalInput } from '@/lib/leads/admin-leads'
import { WORK_KIND_LABEL, WORK_KINDS, type WorkItem, type WorkKind } from '@/lib/work-items/work-items'
import { cn } from '@/lib/utils'

export type WorkFormContext = { me: string; canAssign: boolean; assignees: LeadAssignee[] }

type Props = WorkFormContext & {
  /** Edit this row; without it the form writes a new one. */
  item?: WorkItem
  /** Write it on this lead. */
  lead?: { id: string; name: string }
  onClose: () => void
}

/** 17:00 tomorrow, the usual "mai em gửi". */
function tomorrowEvening(): string {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  d.setHours(17, 0, 0, 0)
  return toLocalInput(d.toISOString())
}

const label = 'flex flex-col gap-1 text-xs font-semibold text-foreground'
const field = 'w-full rounded-lg border border-border bg-white px-2.5 py-2 text-sm font-normal'

export function WorkItemForm({ item, lead, me, canAssign, assignees, onClose }: Props) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [message, setMessage] = useState('')
  const [kind, setKind] = useState<WorkKind>(item?.kind ?? 'promise')
  const [title, setTitle] = useState(item?.title ?? '')
  const [dueAt, setDueAt] = useState(() => (item ? toLocalInput(item.dueAt) : tomorrowEvening()))
  const [assignedTo, setAssignedTo] = useState(item ? item.assignedTo : me)
  const [customerName, setCustomerName] = useState(item?.customerName ?? '')
  const [quote, setQuote] = useState('')
  const [sourceLabel, setSourceLabel] = useState('')
  const linked = Boolean(lead || item?.leadId)

  return (
    <form
      className="space-y-3 rounded-xl border border-mv-journey-blue/30 bg-sky-50/40 p-4"
      onSubmit={(e) => {
        e.preventDefault()
        const input = { kind, title, dueAt: dueAt ? new Date(dueAt).toISOString() : '', assignedTo, customerName, quote, sourceLabel, leadId: lead?.id ?? item?.leadId ?? '' }
        start(async () => {
          const result = await (item ? updateWorkItemAction(item.id, input) : createWorkItemAction(input))
          setMessage(result.ok ? '' : result.message)
          if (!result.ok) return
          onClose()
          router.refresh()
        })
      }}
    >
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Loại">
        {WORK_KINDS.map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={kind === k}
            onClick={() => setKind(k)}
            className={cn('rounded-full border px-3 py-1 text-sm', kind === k ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-white')}
          >
            {WORK_KIND_LABEL[k]}
          </button>
        ))}
      </div>
      <label className={label}>
        Việc cần làm
        <input required value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} placeholder="VD: Gửi báo giá tour Sapa 30 khách" className={field} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className={label}>
          Hạn xử lý
          <input required type="datetime-local" value={dueAt} onChange={(e) => setDueAt(e.target.value)} className={field} />
        </label>
        {canAssign && (
          <label className={label}>
            Người phụ trách
            <select value={assignedTo} onChange={(e) => setAssignedTo(e.target.value)} className={field}>
              <option value="">Chưa giao</option>
              {assignedTo && !assignees.some((a) => a.id === assignedTo) && <option value={assignedTo}>{assignedTo === me ? 'Tôi' : 'Nhân viên khác'}</option>}
              {assignees.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.id === me ? `${a.name} (tôi)` : a.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {!linked && (
          <label className={label}>
            Khách hoặc đoàn (nếu có)
            <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} maxLength={200} placeholder="VD: Đoàn công ty A" className={field} />
          </label>
        )}
        {!item && (
          <label className={label}>
            Hứa ở đâu (nếu có)
            <input value={sourceLabel} onChange={(e) => setSourceLabel(e.target.value)} maxLength={120} placeholder="VD: Nhóm Zalo đoàn Sapa, gọi điện" className={field} />
          </label>
        )}
      </div>
      {!item && (
        <label className={label}>
          Câu gốc (nếu có)
          <textarea value={quote} onChange={(e) => setQuote(e.target.value)} maxLength={2000} rows={2} placeholder="Dán nguyên câu đã nhắn. Lưu rồi không sửa được, để làm bằng chứng." className={field} />
        </label>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={pending} className="rounded-lg bg-mv-journey-blue px-3.5 py-2 text-sm font-semibold text-white disabled:opacity-50">
          {pending ? 'Đang lưu…' : 'Lưu'}
        </button>
        <button type="button" onClick={onClose} className="rounded-lg px-3.5 py-2 text-sm font-semibold text-foreground ring-1 ring-border">
          Hủy
        </button>
        {message && (
          <p role="alert" className="text-sm text-red-700">
            {message}
          </p>
        )}
      </div>
    </form>
  )
}

export function AddWorkItem({ small, ...props }: Omit<Props, 'item' | 'onClose'> & { small?: boolean }) {
  const [open, setOpen] = useState(false)
  if (open) return <WorkItemForm {...props} onClose={() => setOpen(false)} />
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className={small ? 'inline-flex items-center gap-1 text-xs font-semibold text-mv-journey-blue hover:underline' : 'inline-flex items-center gap-1.5 rounded-lg bg-mv-journey-blue px-3.5 py-2 text-sm font-semibold text-white hover:opacity-90'}
    >
      <Plus className={small ? 'size-3.5' : 'size-4'} aria-hidden /> {small ? 'Ghi lời hứa, việc' : 'Ghi lời hứa hoặc việc'}
    </button>
  )
}
