'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { AlertTriangle, CheckCircle2, Clock, ExternalLink, Loader2, RotateCcw, Sparkles, XCircle } from 'lucide-react'
import { archiveJobAction, retryJobAction } from '@/app/admin/ai-hub/truyen-thong/run-actions'
import type { AiMarketingActionResult } from '@/app/admin/ai-hub/truyen-thong/actions'
import type { AiRun } from '@/app/admin/ai-hub/truyen-thong/load'
import { cn } from '@/lib/utils'

const STATUS: Record<AiRun['status'], { label: string; tone: string }> = {
  queued: { label: 'Đang chờ', tone: 'bg-slate-100 text-slate-700' },
  processing: { label: 'Đang soạn', tone: 'bg-sky-100 text-sky-900' },
  ready: { label: 'Đã có bài nháp', tone: 'bg-emerald-100 text-emerald-900' },
  done: { label: 'Không có tin mới', tone: 'bg-slate-100 text-slate-700' },
  failed: { label: 'Lỗi', tone: 'bg-red-100 text-red-800' },
  archived: { label: 'Đã ẩn', tone: 'bg-slate-100 text-slate-500' },
}

const ARTICLE_STATUS: Record<string, string> = { DRAFT: 'Nháp', IN_REVIEW: 'Chờ duyệt', APPROVED: 'Đã duyệt', PUBLISHED: 'Đã đăng', SCHEDULED: 'Hẹn đăng', ARCHIVED: 'Lưu trữ' }

const time = (iso: string) => (iso ? new Date(iso).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '')
const usd = (v: number) => `${v.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD`

function RunRow({ run }: { run: AiRun }) {
  const [result, setResult] = useState<AiMarketingActionResult | null>(null)
  const [pending, start] = useTransition()
  const act = (fn: () => Promise<AiMarketingActionResult>) => start(async () => setResult(await fn()))
  const errors = run.checks.filter((c) => c.level === 'error')
  const warns = run.checks.filter((c) => c.level === 'warn')
  const s = STATUS[run.status]
  return (
    <li className="space-y-2 px-4 py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold', s.tone)}>
          {run.status === 'processing' || run.status === 'queued' ? <Loader2 className="size-3 animate-spin" aria-hidden /> : null}
          {s.label}
        </span>
        <span className="text-sm font-semibold text-foreground">{run.topicTitle}</span>
        <span className="text-xs text-muted-foreground">
          {time(run.createdAt)} · {run.auto ? 'chạy tự động' : 'bấm Soạn ngay'}
          {run.costUsd > 0 && ` · ${usd(run.costUsd)} · ${run.searchCount} lượt tìm`}
        </span>
        <span className="ml-auto inline-flex gap-3 text-xs">
          {run.status === 'failed' && (
            <button type="button" disabled={pending} onClick={() => act(() => retryJobAction(run.id))} className="inline-flex items-center gap-1 font-medium text-mv-journey-blue hover:underline disabled:opacity-50">
              <RotateCcw className="size-3.5" aria-hidden /> Chạy lại
            </button>
          )}
          {(run.status === 'ready' || run.status === 'failed' || run.status === 'done') && (
            <button type="button" disabled={pending} onClick={() => act(() => archiveJobAction(run.id))} className="font-medium text-muted-foreground hover:underline disabled:opacity-50">
              Ẩn
            </button>
          )}
        </span>
      </div>
      {run.articleId && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <Link href={`/admin/tin-tuc/${run.articleId}`} className="font-semibold text-mv-journey-blue hover:underline">
            {run.articleTitle || 'Mở bài nháp'}
          </Link>
          {run.articleStatus && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-900">Tin tức: {ARTICLE_STATUS[run.articleStatus] ?? run.articleStatus}</span>}
          {run.socialCount > 0 && (
            <Link href="/admin/chia-se" className="text-xs font-medium text-mv-journey-blue hover:underline">
              {run.socialCount} bài mạng xã hội nháp →
            </Link>
          )}
        </p>
      )}
      {run.cover && (
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          {/* eslint-disable-next-line @next/next/no-img-element -- brand cover drawn by /anh-bia */}
          <img src={run.cover.path} alt="" className="h-14 w-[107px] shrink-0 rounded-md border border-border object-cover" loading="lazy" />
          <span>{run.cover.note || 'Ảnh bìa'} · đổi ảnh trong trang sửa bài</span>
        </div>
      )}
      {run.editNote && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">Cần sửa (từ Telegram): {run.editNote}</p>}
      {run.noNewsReason && <p className="text-sm text-muted-foreground">AI không viết bài: {run.noNewsReason}</p>}
      {run.error && <p className="text-sm text-red-700">{run.error}</p>}
      {(errors.length > 0 || warns.length > 0) && (
        <ul className="space-y-1 text-xs">
          {errors.map((c, i) => (
            <li key={`e${i}`} className="flex gap-1.5 text-red-700">
              <XCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden /> {c.message}
            </li>
          ))}
          {warns.map((c, i) => (
            <li key={`w${i}`} className="flex gap-1.5 text-amber-800">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden /> {c.message}
            </li>
          ))}
        </ul>
      )}
      {run.status === 'ready' && errors.length === 0 && (
        <p className="flex items-center gap-1.5 text-xs text-emerald-700">
          <CheckCircle2 className="size-3.5" aria-hidden /> Không có lỗi chặn. Biên tập viên đọc lại, sửa ảnh bìa rồi gửi duyệt như bài thường.
        </p>
      )}
      {run.citations.length > 0 && (
        <details className="text-xs">
          <summary className="cursor-pointer font-medium text-foreground">Nguồn AI đã dùng ({run.citations.length})</summary>
          <ul className="mt-1 space-y-1 pl-4">
            {run.citations.map((c) => (
              <li key={c.url}>
                <a href={c.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-mv-journey-blue hover:underline">
                  {c.title} <ExternalLink className="size-3" aria-hidden />
                </a>{' '}
                <span className="text-muted-foreground">
                  · {c.domain} · {c.tier === 'official' ? 'nhóm A' : 'nhóm B'}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
      {result && <p className={cn('text-xs', result.ok ? 'text-emerald-700' : 'text-red-700')}>{result.message}</p>}
    </li>
  )
}

export function AiMarketingRunsPanel({
  runs,
  budget,
  autoRun,
  draftsPerDay,
  configured,
  canEditSettings,
}: {
  runs: AiRun[]
  budget: { spentUsd: number; capUsd: number; exhausted: boolean }
  autoRun: boolean
  draftsPerDay: number
  configured: boolean
  canEditSettings: boolean
}) {
  const pct = Math.min(100, Math.round((budget.spentUsd / budget.capUsd) * 100))
  return (
    <div className="max-w-5xl space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">Trợ lý truyền thông</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          AI chỉ tìm tin trong các trang được phép bên dưới, viết bài nháp Tin tức kèm bài mạng xã hội nháp. Không bài nào tự lên web: biên tập viên đọc lại, gửi duyệt và đăng như bài thường.
        </p>
      </div>

      {!configured && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Máy chủ chưa có khóa Claude API (ANTHROPIC_API_KEY), nên chưa soạn được bài.</p>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Clock className="size-4 text-mv-journey-blue" aria-hidden /> Chạy tự động 06:00 sáng
          </p>
          <p className={cn('mt-1 text-sm', autoRun ? 'text-emerald-700' : 'text-muted-foreground')}>
            {autoRun ? `Đang BẬT: mỗi sáng soạn ${draftsPerDay} bài nháp theo kế hoạch tuần.` : 'Đang TẮT. Thử vài bài bằng nút "Soạn ngay" trước, hài lòng thì bật.'}
          </p>
          {canEditSettings && (
            <Link href="/admin/noi-dung/tro-ly-truyen-thong" className="mt-2 inline-block text-xs font-semibold text-mv-journey-blue hover:underline">
              Bật/tắt và sửa quy tắc viết →
            </Link>
          )}
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Sparkles className="size-4 text-mv-journey-blue" aria-hidden /> Chi phí tháng này
          </p>
          <p className={cn('mt-1 text-sm', budget.exhausted ? 'text-red-700' : 'text-foreground')}>
            {usd(budget.spentUsd)} / {usd(budget.capUsd)}
            {budget.exhausted && ': đã chạm trần, tháng sau chạy lại.'}
          </p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
            <div className={cn('h-full rounded-full', pct >= 90 ? 'bg-red-500' : pct >= 70 ? 'bg-amber-500' : 'bg-emerald-500')} style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold text-foreground">Lượt soạn gần đây</h2>
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {runs.map((r) => (
            <RunRow key={`${r.id}-${r.status}`} run={r} />
          ))}
          {runs.length === 0 && <li className="px-4 py-6 text-sm text-muted-foreground">Chưa có lượt soạn nào. Bấm “Soạn ngay” ở một chủ đề bên dưới để thử.</li>}
        </ul>
      </section>
    </div>
  )
}
