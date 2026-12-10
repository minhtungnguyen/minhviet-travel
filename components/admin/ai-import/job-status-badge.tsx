import { Loader2 } from 'lucide-react'
import { AI_JOB_STATUS_LABEL, type AiJobStatus } from '@/lib/ai-import/job-model'
import { cn } from '@/lib/utils'

const TONE: Record<AiJobStatus, string> = {
  queued: 'bg-slate-100 text-slate-700',
  processing: 'bg-sky-100 text-sky-800',
  ready: 'bg-amber-100 text-amber-900',
  failed: 'bg-red-100 text-red-700',
  imported: 'bg-emerald-100 text-emerald-800',
  rejected: 'bg-slate-200 text-slate-600',
}

export function JobStatusBadge({ status }: { status: AiJobStatus }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold', TONE[status])}>
      {(status === 'queued' || status === 'processing') && <Loader2 className="size-3 animate-spin" />}
      {AI_JOB_STATUS_LABEL[status]}
    </span>
  )
}
