'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlarmClock, Check, Quote, RotateCcw, UserRound } from 'lucide-react'
import { claimWorkItemAction, setWorkStatusAction, type WorkActionResult } from '@/app/admin/viec/actions'
import { WorkItemForm, type WorkFormContext } from '@/components/admin/work-items/work-item-form'
import { assigneeLabel, DUE_LABEL, formatLeadTime, type AssigneeNames, type DueState } from '@/lib/leads/admin-leads'
import { WORK_KIND_LABEL, WORK_SOURCE_LABEL, type WorkItem, type WorkKind } from '@/lib/work-items/work-items'
import { cn } from '@/lib/utils'

const KIND_TONE: Record<WorkKind, string> = {
  promise: 'bg-violet-50 text-violet-800',
  task: 'bg-sky-50 text-sky-800',
  need: 'bg-emerald-50 text-emerald-800',
  complaint: 'bg-red-50 text-red-700',
}
const DUE_TONE: Record<DueState, string> = {
  overdue: 'bg-red-600 text-white',
  today: 'bg-amber-100 text-amber-900',
  upcoming: 'bg-slate-100 text-slate-700',
  none: 'bg-slate-100 text-slate-700',
}
const btn = 'inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-semibold ring-1 disabled:opacity-50'

type Props = WorkFormContext & {
  item: WorkItem
  /** Worked out on the server, so the badge does not change while the page loads. */
  due: DueState
  names: AssigneeNames
  /** On a lead card the customer and the link to the lead are already there. */
  inLead?: boolean
}

export function WorkItemRow({ item, due, names, me, canAssign, assignees, inLead }: Props) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [mode, setMode] = useState<'view' | 'edit' | 'done' | 'cancelled'>('view')
  const [note, setNote] = useState('')
  const [message, setMessage] = useState('')
  const who = (id: string) => (id && id === me ? 'Tôi' : assigneeLabel(id, names))
  const open = item.status === 'open'

  const run = (fn: () => Promise<WorkActionResult>) =>
    start(async () => {
      const result = await fn()
      setMessage(result.ok ? '' : result.message)
      if (!result.ok) return
      setMode('view')
      setNote('')
      router.refresh()
    })

  if (mode === 'edit')
    return (
      <li>
        <WorkItemForm item={item} me={me} canAssign={canAssign} assignees={assignees} onClose={() => setMode('view')} />
      </li>
    )

  return (
    <li className={cn('rounded-xl border bg-card p-3.5', due === 'overdue' ? 'border-red-300' : 'border-border')}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-64">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className={cn('rounded-full px-2 py-0.5 font-semibold', KIND_TONE[item.kind])}>{WORK_KIND_LABEL[item.kind]}</span>
            {open ? (
              <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold', DUE_TONE[due])}>
                {due === 'overdue' && <AlarmClock className="size-3" aria-hidden />}
                {due === 'none' ? 'Chưa có hạn' : `${DUE_LABEL[due]} ${formatLeadTime(item.dueAt)}`}
              </span>
            ) : (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                {item.status === 'done' ? 'Xong' : 'Đã bỏ'} {formatLeadTime(item.closedAt)}
                {item.closedBy && ` · ${who(item.closedBy)}`}
              </span>
            )}
            <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold', item.assignedTo ? 'bg-slate-50 text-slate-700' : 'bg-amber-100 text-amber-900')}>
              <UserRound className="size-3" aria-hidden /> {who(item.assignedTo)}
            </span>
          </div>
          <p className={cn('mt-1.5 text-sm font-semibold break-words text-foreground', !open && 'text-muted-foreground')}>{item.title}</p>
          {item.quote && (
            <p className="mt-1 flex gap-1.5 text-sm break-words whitespace-pre-line text-foreground/80">
              <Quote className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-label="Câu gốc" /> {item.quote}
            </p>
          )}
          {item.resultNote && <p className="mt-1 text-sm break-words text-foreground/80">Kết quả: {item.resultNote}</p>}
          <p className="mt-1.5 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
            {!inLead &&
              item.customerName &&
              (item.leadId ? (
                <Link href={`/admin/leads?giai_doan=all&q=${encodeURIComponent(item.customerName)}`} className="font-semibold text-mv-journey-blue hover:underline">
                  {item.customerName}
                </Link>
              ) : (
                <span className="font-semibold text-foreground">{item.customerName}</span>
              ))}
            <span>{item.sourceLabel || WORK_SOURCE_LABEL[item.source]}</span>
            <span>
              Ghi {formatLeadTime(item.createdAt)}
              {item.createdBy && ` · ${who(item.createdBy)}`}
            </span>
          </p>
        </div>
        {mode === 'view' && (
          <div className="flex flex-wrap gap-1.5">
            {open ? (
              <>
                {!item.assignedTo && (
                  <button type="button" disabled={pending} onClick={() => run(() => claimWorkItemAction(item.id))} className={cn(btn, 'text-mv-journey-blue ring-mv-journey-blue/40')}>
                    Nhận việc
                  </button>
                )}
                <button type="button" disabled={pending} onClick={() => setMode('done')} className={cn(btn, 'bg-emerald-700 text-white ring-emerald-700')}>
                  <Check className="size-4" aria-hidden /> Xong
                </button>
                <button type="button" disabled={pending} onClick={() => setMode('edit')} className={cn(btn, 'ring-border')}>
                  Sửa
                </button>
                <button type="button" disabled={pending} onClick={() => setMode('cancelled')} className={cn(btn, 'text-muted-foreground ring-border')}>
                  Bỏ
                </button>
              </>
            ) : (
              <button type="button" disabled={pending} onClick={() => run(() => setWorkStatusAction(item.id, 'open'))} className={cn(btn, 'ring-border')}>
                <RotateCcw className="size-3.5" aria-hidden /> Mở lại
              </button>
            )}
          </div>
        )}
      </div>
      {(mode === 'done' || mode === 'cancelled') && (
        <form
          className="mt-3 flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            run(() => setWorkStatusAction(item.id, mode, note))
          }}
        >
          <input
            autoFocus
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            aria-label={mode === 'done' ? 'Kết quả' : 'Lý do bỏ'}
            placeholder={mode === 'done' ? 'Kết quả (không bắt buộc)' : 'Lý do bỏ (không bắt buộc)'}
            className="min-w-52 flex-1 rounded-lg border border-border bg-white px-2.5 py-1.5 text-sm"
          />
          <button type="submit" disabled={pending} className={cn(btn, 'bg-mv-journey-blue text-white ring-mv-journey-blue')}>
            {pending ? 'Đang lưu…' : mode === 'done' ? 'Xác nhận xong' : 'Xác nhận bỏ'}
          </button>
          <button type="button" onClick={() => setMode('view')} className={cn(btn, 'ring-border')}>
            Quay lại
          </button>
        </form>
      )}
      {message && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {message}
        </p>
      )}
    </li>
  )
}
