'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Copy, Merge, Undo2 } from 'lucide-react'
import { mergeLeadAction, unmergeLeadAction, type LeadActionResult } from '@/app/admin/leads/actions'
import { formatLeadTime } from '@/lib/leads/admin-leads'

type Other = { id: string; name: string; submittedAt: string }
type Props = { id: string; duplicateOf: string; mergedInto?: Other; others: Other[]; olderTarget?: Other }

/** Gợi ý trùng / gộp cho một khách. Không bao giờ xóa: bản bị gộp vẫn nằm trong mục Tất cả. */
export function LeadMerge({ id, duplicateOf, mergedInto, others, olderTarget }: Props) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [message, setMessage] = useState('')
  const run = (fn: () => Promise<LeadActionResult>) =>
    start(async () => {
      const r = await fn()
      setMessage(r.ok ? '' : r.message)
      if (r.ok) router.refresh()
    })

  if (duplicateOf) {
    return (
      <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-700">
        <Merge className="size-3.5" aria-hidden /> Đã gộp vào khách cũ{mergedInto ? `: ${mergedInto.name} (${formatLeadTime(mergedInto.submittedAt)})` : ''}.
        <button type="button" disabled={pending} onClick={() => run(() => unmergeLeadAction(id))} className="inline-flex items-center gap-1 font-semibold text-mv-journey-blue hover:underline disabled:opacity-50">
          <Undo2 className="size-3" aria-hidden /> Tách ra
        </button>
        {message && <span className="text-red-700">{message}</span>}
      </div>
    )
  }
  if (others.length === 0) return null
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
      <Copy className="size-3.5" aria-hidden /> Có thể trùng (cùng SĐT/email) với: {others.map((o) => `${o.name} (${formatLeadTime(o.submittedAt)})`).join(', ')}.
      {olderTarget && (
        <button type="button" disabled={pending} onClick={() => run(() => mergeLeadAction(id, olderTarget.id))} className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 font-semibold ring-1 ring-amber-600/40 disabled:opacity-50">
          <Merge className="size-3" aria-hidden /> Gộp vào khách cũ
        </button>
      )}
      {message && <span className="text-red-700">{message}</span>}
    </div>
  )
}
