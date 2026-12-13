'use client'

import { useState } from 'react'
import { Check, ChevronDown, Clock, History, ListChecks, Lock, UserRound } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { PipelineTone, PipelineView } from '@/lib/pipelines/types'

/**
 * One card that answers the 5 questions of any work item: which step it is
 * at, who holds it, by when, what may be pressed next, and what happened
 * before. Same card for bài viết, Nhập bằng AI (and later tour, lead), so
 * a new staff member learns it once. Like the routing slip stapled to a
 * paper file: whoever picks it up sees where it is and what to do.
 *
 * Buttons that actually move the item stay in the page; the card lists
 * which of them this person may use and why the others are locked
 * (computed on the server from lib/pipelines).
 */

const TONE: Record<PipelineTone, string> = {
  slate: 'bg-slate-100 text-slate-700 ring-slate-200',
  amber: 'bg-amber-50 text-amber-800 ring-amber-200',
  sky: 'bg-sky-50 text-sky-800 ring-sky-200',
  emerald: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  violet: 'bg-violet-50 text-violet-800 ring-violet-200',
  red: 'bg-red-50 text-red-700 ring-red-200',
}

const vnDateTime = (iso: string) =>
  new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(iso))

export function PipelineCard({ view, className }: { view: PipelineView; className?: string }) {
  const [openGuide, setOpenGuide] = useState(false)
  const [openHistory, setOpenHistory] = useState(false)
  const { current } = view
  // Only when sending back was the LAST step (a resubmitted post no longer shows the old note).
  const latest = view.history[0]
  const lastReturn = latest?.reason && /Trả lại|Từ chối/.test(latest.what) ? latest : null

  return (
    <section className={cn('rounded-xl border border-border bg-card p-4 shadow-sm', className)} aria-label={view.flowLabel}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{view.flowLabel}</p>
        <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1', TONE[current.tone])}>
          {current.position > 0 ? `Bước ${current.position}/${current.total}: ` : ''}
          {current.label}
        </span>
      </div>

      {/* Progress bar: full on desktop, compact on phones. */}
      <ol className="mt-3 hidden items-center gap-1 sm:flex">
        {view.progress.map((p, i) => (
          <li key={p.key} className="flex min-w-0 flex-1 items-center gap-1">
            <span
              className={cn(
                'flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                p.state === 'done' && 'bg-emerald-600 text-white',
                p.state === 'current' && 'bg-primary text-primary-foreground ring-4 ring-primary/20',
                p.state === 'todo' && 'bg-muted text-muted-foreground',
              )}
            >
              {p.state === 'done' ? <Check className="size-3.5" /> : i + 1}
            </span>
            <span className={cn('truncate text-xs', p.state === 'current' ? 'font-semibold text-foreground' : 'text-muted-foreground')}>{p.label}</span>
            {i < view.progress.length - 1 && <span className={cn('h-0.5 flex-1 rounded', p.state === 'done' ? 'bg-emerald-500' : 'bg-border')} />}
          </li>
        ))}
      </ol>
      <div className="mt-3 flex gap-1 sm:hidden" aria-hidden>
        {view.progress.map((p) => (
          <span key={p.key} className={cn('h-1.5 flex-1 rounded-full', p.state === 'done' ? 'bg-emerald-500' : p.state === 'current' ? 'bg-primary' : 'bg-border')} />
        ))}
      </div>

      <div className="mt-4 rounded-lg bg-muted/50 p-3">
        <p className="text-xs font-semibold text-muted-foreground">Việc tiếp theo</p>
        <p className="mt-0.5 text-sm font-medium text-foreground">{current.next}</p>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <UserRound className="size-3.5" /> Người giữ: <b className="font-semibold text-foreground">{current.holder}</b>
          </span>
          {current.due && (
            <span className={cn('inline-flex items-center gap-1', current.due.overdue && 'font-semibold text-red-600')}>
              <Clock className="size-3.5" /> {current.due.overdue ? 'Quá hạn từ' : 'Hạn'} {vnDateTime(current.due.at)}
            </span>
          )}
        </div>
      </div>

      {lastReturn && (
        <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <b>{lastReturn.what}</b> ({lastReturn.who}, {vnDateTime(lastReturn.at)}): {lastReturn.reason}
        </p>
      )}

      {view.actions.length > 0 && (
        <div className="mt-3">
          <p className="text-xs font-semibold text-muted-foreground">Bạn được làm ở bước này</p>
          <ul className="mt-1 space-y-1">
            {view.actions.map((a) => (
              <li key={a.key} className="flex items-start gap-2 text-sm">
                {a.allowed ? <Check className="mt-0.5 size-4 shrink-0 text-emerald-600" /> : <Lock className="mt-0.5 size-4 shrink-0 text-muted-foreground" />}
                <span className={a.allowed ? 'text-foreground' : 'text-muted-foreground'}>
                  {a.label}
                  {a.allowed && a.reasonRequired && <span className="text-xs text-muted-foreground"> (cần ghi lý do)</span>}
                  {!a.allowed && a.why && <span className="block text-xs">{a.why}</span>}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {view.guide.length > 0 && (
        <div className="mt-3 border-t border-border pt-2">
          <button type="button" className="flex w-full items-center justify-between py-1 text-sm font-medium text-foreground" onClick={() => setOpenGuide((v) => !v)} aria-expanded={openGuide}>
            <span className="inline-flex items-center gap-2">
              <ListChecks className="size-4 text-primary" /> Hướng dẫn bước này
            </span>
            <ChevronDown className={cn('size-4 transition-transform', openGuide && 'rotate-180')} />
          </button>
          {openGuide && (
            <ul className="mt-1 list-disc space-y-1 pl-6 text-sm text-muted-foreground">
              {view.guide.map((g, i) => (
                <li key={i}>{g}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="mt-2 border-t border-border pt-2">
        <button type="button" className="flex w-full items-center justify-between py-1 text-sm font-medium text-foreground" onClick={() => setOpenHistory((v) => !v)} aria-expanded={openHistory}>
          <span className="inline-flex items-center gap-2">
            <History className="size-4 text-primary" /> Lịch sử ({view.history.length})
          </span>
          <ChevronDown className={cn('size-4 transition-transform', openHistory && 'rotate-180')} />
        </button>
        {openHistory &&
          (view.history.length === 0 ? (
            <p className="mt-1 text-sm text-muted-foreground">Chưa có bước nào được ghi lại.</p>
          ) : (
            <ol className="mt-1 space-y-2 border-l border-border pl-4">
              {view.history.map((h, i) => (
                <li key={i} className="text-sm">
                  <p className="text-foreground">
                    <b className="font-semibold">{h.what}</b> · {h.who}
                  </p>
                  <p className="text-xs text-muted-foreground">{vnDateTime(h.at)}</p>
                  {h.reason && <p className="mt-0.5 text-xs text-foreground">Lý do: {h.reason}</p>}
                </li>
              ))}
            </ol>
          ))}
      </div>
    </section>
  )
}
