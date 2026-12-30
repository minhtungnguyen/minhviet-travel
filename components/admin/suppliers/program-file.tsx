'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { FileText, Loader2, RefreshCw, Sparkles } from 'lucide-react'
import { sendFileToAiImportAction, type SendFileResult, type SendFileTarget } from '@/app/admin/nha-cung-cap/[id]/ai-import-actions'
import { driveFileOf } from '@/lib/google-sheets/drive-link'
import type { FileImport, RowState } from '@/lib/supplier-sheets/file-imports'
import { cn } from '@/lib/utils'

const SMALL = 'inline-flex min-h-8 items-center gap-1 rounded-md border border-border px-2 text-xs hover:border-primary disabled:opacity-60'
const ROW: Record<RowState, { label: string; className: string }> = {
  NEW: { label: 'Chưa nhập', className: 'bg-muted text-muted-foreground' },
  READING: { label: 'AI đang đọc', className: 'bg-sky-100 text-sky-900' },
  READY: { label: 'Chờ duyệt', className: 'bg-amber-100 text-amber-900' },
  DONE: { label: 'Đã có tour', className: 'bg-emerald-100 text-emerald-900' },
  FAILED: { label: 'Đọc lỗi', className: 'bg-red-100 text-red-800' },
}

export function RowStateBadge({ state }: { state: RowState }) {
  return <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', ROW[state].className)}>{ROW[state].label}</span>
}

/** One programme file: open it, or send it straight to AI Import. */
export function ProgramFile({ supplierId, target, label, job, canImport }: { supplierId: string; target: SendFileTarget; label: string; job?: FileImport; canImport: boolean }) {
  const router = useRouter()
  const [result, setResult] = useState<SendFileResult | null>(null)
  const [pending, start] = useTransition()
  const send = (confirmed?: SendFileResult['ask']) =>
    start(async () => {
      const r = await sendFileToAiImportAction(supplierId, target, confirmed).catch((): SendFileResult => ({ ok: false, message: 'Mất kết nối. Tải lại trang rồi thử lại.' }))
      setResult(r)
      if (r.ok) router.refresh()
    })
  const sendable = canImport && driveFileOf(target.link) !== null
  const kept = job && ['ready', 'imported'].includes(job.status)
  const reading = job && ['queued', 'processing'].includes(job.status)

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <a href={target.link} target="_blank" rel="noreferrer noopener" className={SMALL}><FileText className="size-3.5" aria-hidden /> {label}</a>
        {canImport && reading && <Link href={`/admin/nhap-ai/${job.jobId}`} className={cn(SMALL, 'border-sky-200 bg-sky-50 text-sky-900')}><Loader2 className="size-3.5 animate-spin" aria-hidden /> AI đang đọc, bấm để xem</Link>}
        {canImport && job?.status === 'ready' && <Link href={`/admin/nhap-ai/${job.jobId}`} className={cn(SMALL, 'border-amber-300 bg-amber-50 font-semibold text-amber-900')}>Chờ duyệt, mở bản nháp</Link>}
        {canImport && job?.status === 'imported' && <Link href={job.tourId ? `/admin/tour-ghep/${job.tourId}` : `/admin/nhap-ai/${job.jobId}`} className={cn(SMALL, 'border-emerald-300 bg-emerald-50 font-semibold text-emerald-900')}>Đã nhập, mở tour</Link>}
        {canImport && job?.status === 'failed' && <Link href={`/admin/nhap-ai/${job.jobId}`} className={cn(SMALL, 'border-red-200 bg-red-50 text-red-800')}>Lần trước đọc lỗi, xem lý do</Link>}
        {sendable && !reading && (
          <button type="button" disabled={pending} onClick={() => send()} className={cn(SMALL, !kept && 'border-primary bg-primary/5 font-semibold text-primary')}>
            {pending ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : kept ? <RefreshCw className="size-3.5" aria-hidden /> : <Sparkles className="size-3.5" aria-hidden />}
            {pending ? 'Đang lấy file từ Drive...' : kept ? 'Kiểm tra bản mới' : job ? 'Đưa vào lại' : 'Đưa vào AI Import'}
          </button>
        )}
      </div>
      {result && !pending && (
        <div role="status" className={cn('rounded-lg p-3 text-xs sm:text-sm', result.ok ? 'bg-success/10 text-success' : result.ask ? 'bg-amber-50 text-amber-900' : 'bg-red-50 text-red-800')}>
          <p>{result.message}</p>
          {(result.jobId || result.ask) && (
            <div className="mt-2 flex flex-wrap gap-2">
              {result.jobId && <Link href={`/admin/nhap-ai/${result.jobId}`} className={cn(SMALL, 'bg-background font-semibold text-foreground')}>{result.ask ? 'Mở bản đã nhập' : 'Xem ở AI Import'}</Link>}
              {result.ask && <button type="button" onClick={() => send(result.ask)} className={cn(SMALL, 'bg-background text-foreground')}>Vẫn cho AI đọc (khoảng 0,2 USD)</button>}
              {result.ask && <button type="button" onClick={() => setResult(null)} className={cn(SMALL, 'bg-background text-foreground')}>Thôi</button>}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
