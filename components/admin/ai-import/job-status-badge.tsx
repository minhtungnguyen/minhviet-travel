import { Loader2 } from 'lucide-react'
import { AI_JOB_STATUS_LABEL, type AiJobStatus } from '@/lib/ai-import/job-model'
import { aiErrorLabel, type AiErrorCategory, type ClassifiedAiError } from '@/lib/ai-import/errors'
import { cn } from '@/lib/utils'

const TONE: Record<AiJobStatus, string> = {
  queued: 'bg-slate-100 text-slate-700',
  processing: 'bg-sky-100 text-sky-800',
  ready: 'bg-amber-100 text-amber-900',
  failed: 'bg-red-100 text-red-700',
  imported: 'bg-emerald-100 text-emerald-800',
  rejected: 'bg-slate-200 text-slate-600',
}

/** Config / provider faults are not the uploader's mistake: amber, not red. */
const FAILED_TONE: Record<AiErrorCategory, string> = {
  config: 'bg-orange-100 text-orange-800',
  provider: 'bg-orange-100 text-orange-800',
  document: 'bg-red-100 text-red-700',
  data: 'bg-red-100 text-red-700',
  system: 'bg-red-100 text-red-700',
}

export function JobStatusBadge({ status, error }: { status: AiJobStatus; error?: ClassifiedAiError | null }) {
  const failedWith = status === 'failed' && error ? error : null
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold', failedWith ? FAILED_TONE[failedWith.category] : TONE[status])}>
      {(status === 'queued' || status === 'processing') && <Loader2 className="size-3 animate-spin" />}
      {failedWith ? aiErrorLabel(failedWith) : AI_JOB_STATUS_LABEL[status]}
    </span>
  )
}
