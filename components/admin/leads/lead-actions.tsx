'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Eye, EyeOff, Hand, ShieldAlert, Undo2, X } from 'lucide-react'
import { assignLeadAction, claimLeadAction, setDealValueAction, setLeadReadAction, setLeadSpamAction, setLeadStageAction, type LeadActionResult } from '@/app/admin/leads/actions'
import type { LeadAssignee } from '@/app/admin/leads/load'
import { formatVnd, MAX_DEAL_VALUE, parseVnd, SALES_STAGES, SALES_STAGE_LABEL, type SalesStage } from '@/lib/leads/admin-leads'
import { cn } from '@/lib/utils'

type Props = {
  id: string
  stage: SalesStage
  isRead: boolean
  isSpam: boolean
  assignedTo: string
  canAssign: boolean
  assignees: LeadAssignee[]
  /** Stage names + "Khách không mua" reasons from Admin settings. */
  labels?: Record<SalesStage, string>
  lostReasons?: string[]
  /** Only CEO / sales managers / system admins see and edit the estimated value. */
  canSeeValue?: boolean
  value?: number | null
}

export function LeadActions({ id, stage, isRead, isSpam, assignedTo, canAssign, assignees, labels = SALES_STAGE_LABEL, lostReasons = [], canSeeValue = false, value = null }: Props) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [message, setMessage] = useState('')
  // Choosing "Khách không mua" opens a small reason picker instead of saving at once.
  const [askLost, setAskLost] = useState(false)
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const [valueText, setValueText] = useState(value != null ? new Intl.NumberFormat('vi-VN').format(value) : '')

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
            value={askLost ? 'lost' : stage}
            disabled={pending}
            onChange={(e) => {
              const next = e.target.value as SalesStage
              if (next === 'lost') {
                setAskLost(true)
                setMessage('')
                return
              }
              setAskLost(false)
              run(() => setLeadStageAction(id, next))
            }}
            className="rounded-lg border border-border bg-white px-2 py-1.5 text-xs font-semibold"
          >
            {SALES_STAGES.map((s) => (
              <option key={s} value={s}>
                {labels[s]}
              </option>
            ))}
          </select>
        </label>
      )}
      {!isSpam && canSeeValue && (
        <form
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground"
          onSubmit={(e) => {
            e.preventDefault()
            const parsed = parseVnd(valueText)
            if (parsed !== null && (Number.isNaN(parsed) || parsed > MAX_DEAL_VALUE)) {
              setMessage('Nhập số tiền VND, ví dụ 45000000 hoặc 45 triệu.')
              return
            }
            run(() => setDealValueAction(id, parsed))
          }}
        >
          <label htmlFor={`value-${id}`}>Giá trị dự kiến</label>
          <input
            id={`value-${id}`}
            value={valueText}
            onChange={(e) => setValueText(e.target.value)}
            inputMode="numeric"
            placeholder="VD: 45 triệu"
            title={value != null ? formatVnd(value) : 'Chỉ CEO, quản lý kinh doanh và quản trị hệ thống thấy số này'}
            className="w-32 rounded-lg border border-border bg-white px-2 py-1.5 text-xs"
          />
          <button type="submit" disabled={pending} className={cn(btn, 'bg-white text-mv-journey-blue ring-mv-journey-blue/30')}>
            Lưu
          </button>
        </form>
      )}
      {!isSpam && askLost && (
        <div className="basis-full rounded-lg border border-slate-300 bg-slate-50 p-3 text-xs">
          <p className="font-semibold text-foreground">Chuyển sang &quot;{labels.lost}&quot;: vì sao khách không mua?</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {lostReasons.map((r) => (
              <label key={r} className={cn('cursor-pointer rounded-full px-2.5 py-1 font-semibold ring-1', reason === r ? 'bg-slate-700 text-white ring-slate-700' : 'bg-white text-foreground ring-border')}>
                <input type="radio" name={`lost-${id}`} value={r} checked={reason === r} onChange={() => setReason(r)} className="sr-only" />
                {r}
              </label>
            ))}
          </div>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            placeholder="Ghi chú thêm (không bắt buộc), VD: khách hẹn quý sau"
            className="mt-2 w-full rounded-lg border border-border bg-white px-2 py-1.5 text-xs"
          />
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              disabled={pending || !reason}
              onClick={() =>
                run(async () => {
                  const result = await setLeadStageAction(id, 'lost', reason, note)
                  if (result.ok) setAskLost(false)
                  return result
                })
              }
              className={cn(btn, 'bg-slate-700 text-white ring-slate-700')}
            >
              <Check className="size-3.5" /> Lưu
            </button>
            <button type="button" disabled={pending} onClick={() => setAskLost(false)} className={cn(btn, 'bg-white text-foreground ring-border')}>
              <X className="size-3.5" /> Hủy
            </button>
          </div>
        </div>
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
