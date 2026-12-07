'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff, Hand, ShieldAlert, Undo2 } from 'lucide-react'
import { assignLeadAction, claimLeadAction, setLeadReadAction, setLeadSpamAction, setLeadStageAction, type LeadActionResult } from '@/app/admin/leads/actions'
import type { LeadAssignee } from '@/app/admin/leads/load'
import { SALES_STAGES, SALES_STAGE_LABEL, type SalesStage } from '@/lib/leads/admin-leads'
import { cn } from '@/lib/utils'

type Props = { id: string; stage: SalesStage; isRead: boolean; isSpam: boolean; assignedTo: string; canAssign: boolean; assignees: LeadAssignee[] }

export function LeadActions({ id, stage, isRead, isSpam, assignedTo, canAssign, assignees }: Props) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [message, setMessage] = useState('')

  const run = (fn: () => Promise<LeadActionResult>) =>
    start(async () => {
      const result = await fn()
      setMessage(result.ok ? '' : result.message)
      if (result.ok) router.refresh()
    })

  const btn = 'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold ring-1 disabled:opacity-50'
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      {!isSpam && canAssign && assignees.length > 0 && (
        <label className="inline-flex items-center gap-2 text-xs font-semibold text-foreground">
          Giao cho
          <select
            value={assignedTo}
            disabled={pending}
            onChange={(e) => run(() => assignLeadAction(id, e.target.value || null))}
            className="rounded-lg border border-border bg-white px-2 py-1.5 text-xs font-semibold"
          >
            <option value="">Chưa giao</option>
            {assignedTo && !assignees.some((a) => a.id === assignedTo) && <option value={assignedTo}>Nhân viên khác</option>}
            {assignees.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {!isSpam && !canAssign && !assignedTo && (
        <button type="button" disabled={pending} onClick={() => run(() => claimLeadAction(id))} className={cn(btn, 'bg-mv-journey-blue text-white ring-mv-journey-blue')}>
          <Hand className="size-3.5" /> Nhận khách
        </button>
      )}
      {!isSpam && (
        <label className="inline-flex items-center gap-2 text-xs font-semibold text-foreground">
          Giai đoạn
          <select
            value={stage}
            disabled={pending}
            onChange={(e) => run(() => setLeadStageAction(id, e.target.value as SalesStage))}
            className="rounded-lg border border-border bg-white px-2 py-1.5 text-xs font-semibold"
          >
            {SALES_STAGES.map((s) => (
              <option key={s} value={s}>
                {SALES_STAGE_LABEL[s]}
              </option>
            ))}
          </select>
        </label>
      )}
      {!isSpam && (
        <button type="button" disabled={pending} onClick={() => run(() => setLeadReadAction(id, !isRead))} className={cn(btn, 'bg-white text-mv-journey-blue ring-mv-journey-blue/30')}>
          {isRead ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />} {isRead ? 'Đánh dấu chưa đọc' : 'Đánh dấu đã đọc'}
        </button>
      )}
      <button type="button" disabled={pending} onClick={() => run(() => setLeadSpamAction(id, !isSpam))} className={cn(btn, isSpam ? 'bg-white text-foreground ring-border' : 'bg-white text-red-700 ring-red-600/30')}>
        {isSpam ? <Undo2 className="size-3.5" /> : <ShieldAlert className="size-3.5" />} {isSpam ? 'Không phải spam' : 'Spam'}
      </button>
      {pending && <span className="text-xs text-muted-foreground">Đang lưu…</span>}
      {message && <span className="text-xs text-red-700">{message}</span>}
    </div>
  )
}
