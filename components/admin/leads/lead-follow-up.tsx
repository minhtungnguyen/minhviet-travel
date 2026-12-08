'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlarmClock, CalendarClock, MessageSquarePlus } from 'lucide-react'
import { addLeadInteractionAction, setNextActionAction, type LeadActionResult } from '@/app/admin/leads/actions'
import { assigneeLabel, DUE_LABEL, formatLeadTime, INTERACTION_KINDS, INTERACTION_LABEL, type AssigneeNames, type DueState, type InteractionKind, type LeadInteraction } from '@/lib/leads/admin-leads'
import { cn } from '@/lib/utils'

type Props = {
  id: string
  nextAction: string
  nextActionDueAt: string
  due: DueState
  interactions: LeadInteraction[]
  names: AssigneeNames
  me: string
}

/** ISO → value for <input type="datetime-local"> in the browser's own time zone. */
function toLocalInput(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const DUE_TONE: Record<Exclude<DueState, 'none'>, string> = {
  overdue: 'bg-red-600 text-white',
  today: 'bg-amber-100 text-amber-900',
  upcoming: 'bg-slate-100 text-slate-700',
}

/** Bước tiếp theo + dòng thời gian (cuộc gọi, Zalo, email, gặp mặt, ghi chú) of one lead. */
export function LeadFollowUp({ id, nextAction, nextActionDueAt, due, interactions, names, me }: Props) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [message, setMessage] = useState('')
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(nextAction)
  const [dueAt, setDueAt] = useState(toLocalInput(nextActionDueAt))
  const [kind, setKind] = useState<InteractionKind>('call')
  const [body, setBody] = useState('')

  const run = (fn: () => Promise<LeadActionResult>, after?: () => void) =>
    start(async () => {
      const result = await fn()
      setMessage(result.ok ? '' : result.message)
      if (result.ok) {
        after?.()
        router.refresh()
      }
    })

  const field = 'rounded-lg border border-border bg-white px-2.5 py-1.5 text-sm'
  return (
    <div className="mt-3 space-y-3 rounded-lg bg-secondary/30 p-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <CalendarClock className="size-4 text-mv-journey-blue" aria-hidden />
        <span className="font-semibold">Bước tiếp theo:</span>
        {nextAction ? (
          <>
            <span className="text-foreground/90">{nextAction}</span>
            {due !== 'none' && (
              <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold', DUE_TONE[due])}>
                {due === 'overdue' && <AlarmClock className="size-3" aria-hidden />}
                {DUE_LABEL[due]} {formatLeadTime(nextActionDueAt)}
              </span>
            )}
          </>
        ) : (
          <span className="text-muted-foreground">chưa có</span>
        )}
        {!editing && (
          <button type="button" onClick={() => setEditing(true)} className="text-xs font-semibold text-mv-journey-blue hover:underline">
            {nextAction ? 'Đổi' : 'Đặt bước tiếp theo'}
          </button>
        )}
      </div>

      {editing && (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            run(() => setNextActionAction(id, text, dueAt ? new Date(dueAt).toISOString() : null), () => setEditing(false))
          }}
        >
          <label className="flex min-w-60 flex-1 flex-col gap-1 text-xs font-semibold">
            Việc cần làm
            <input value={text} onChange={(e) => setText(e.target.value)} maxLength={300} placeholder="VD: Gửi báo giá tour Sapa" className={field} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold">
            Hạn xử lý
            <input type="datetime-local" value={dueAt} onChange={(e) => setDueAt(e.target.value)} className={field} />
          </label>
          <button type="submit" disabled={pending} className="rounded-lg bg-mv-journey-blue px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50">
            Lưu
          </button>
          <button type="button" onClick={() => setEditing(false)} className="rounded-lg px-3 py-1.5 text-sm font-semibold text-foreground ring-1 ring-border">
            Hủy
          </button>
          <span className="w-full text-xs text-muted-foreground">Để trống “Việc cần làm” rồi Lưu để xóa bước tiếp theo.</span>
        </form>
      )}

      <details className="text-sm" open={interactions.length > 0 && interactions.length <= 3}>
        <summary className="cursor-pointer text-xs font-semibold text-mv-journey-blue">Lịch sử chăm sóc ({interactions.length})</summary>
        <form
          className="mt-2 flex flex-wrap items-start gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            run(() => addLeadInteractionAction(id, kind, body), () => setBody(''))
          }}
        >
          <select value={kind} onChange={(e) => setKind(e.target.value as InteractionKind)} className={field} aria-label="Loại">
            {INTERACTION_KINDS.map((k) => (
              <option key={k} value={k}>
                {INTERACTION_LABEL[k]}
              </option>
            ))}
          </select>
          <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={4000} rows={2} placeholder="Kết quả cuộc gọi / nội dung chat Zalo…" className={cn(field, 'min-w-60 flex-1')} />
          <button type="submit" disabled={pending || !body.trim()} className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-sm font-semibold text-mv-journey-blue ring-1 ring-mv-journey-blue/30 disabled:opacity-50">
            <MessageSquarePlus className="size-4" aria-hidden /> Ghi lại
          </button>
        </form>
        {interactions.length > 0 && (
          <ol className="mt-3 space-y-2 border-l-2 border-mv-journey-blue/20 pl-3">
            {interactions.map((it) => (
              <li key={it.id}>
                <p className="text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground">{INTERACTION_LABEL[it.kind]}</span> · {formatLeadTime(it.createdAt)} · {it.createdBy === me ? 'Tôi' : assigneeLabel(it.createdBy, names)}
                </p>
                <p className="whitespace-pre-line text-foreground/90">{it.body}</p>
              </li>
            ))}
          </ol>
        )}
      </details>
      {pending && <span className="text-xs text-muted-foreground">Đang lưu…</span>}
      {message && <p className="text-xs text-red-700">{message}</p>}
    </div>
  )
}
