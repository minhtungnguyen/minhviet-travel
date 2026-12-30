import Link from 'next/link'
import { AlertTriangle, CheckCircle2, FileText, Globe, KeyRound, PauseCircle } from 'lucide-react'
import { ConnectionCheckButton } from '@/components/admin/ai-import/connection-check-button'
import { AiImportUploadForm } from '@/components/admin/ai-import/ai-import-upload-form'
import { AutoRefresh } from '@/components/admin/ai-import/auto-refresh'
import { JobStatusBadge } from '@/components/admin/ai-import/job-status-badge'
import { countFlags } from '@/lib/ai-import/group-tours/checks'
import { AI_PRODUCT_LABEL, type AiImportJob, type AiProductType } from '@/lib/ai-import/job-model'
import { isProgramProduct, programChecksOf } from '@/lib/ai-import/program-kinds'
import { aiErrorHint, aiErrorLabel, type ClassifiedAiError } from '@/lib/ai-import/errors'

type Props = {
  ready: boolean
  configured: boolean
  model: string
  budget: { spent: number; budget: number; left: number; exhausted: boolean }
  /** "Cầu dao" after a configuration fault (lib/ai-import/jobs.ts breakerState). */
  breaker: { open: boolean; error: ClassifiedAiError | null; since: string }
  jobs: AiImportJob[]
  canRun: boolean
  canApprove: boolean
  /** ?loai=… from the "Nhập bằng AI" button of a product list. */
  defaultType?: AiProductType
}

const PRODUCT_TONE: Record<AiProductType, string> = { group_tour: 'bg-sky-100 text-sky-800', custom_tour: 'bg-amber-100 text-amber-900', student_tour: 'bg-violet-100 text-violet-900', hotel: 'bg-teal-100 text-teal-800' }
const time = (iso: string) => (iso ? new Date(iso).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '')

export function AiImportListView({ ready, configured, model, budget, breaker, jobs, canRun, canApprove, defaultType = 'group_tour' }: Props) {
  const busy = jobs.some((j) => j.status === 'queued' || j.status === 'processing')
  const waiting = jobs.filter((j) => j.status === 'ready').length
  return (
    <div className="max-w-6xl space-y-6">
      {busy && <AutoRefresh seconds={5} />}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">Nhập bằng AI</h1>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            Tải file lên (Word, Excel, PowerPoint, PDF, ảnh). AI đọc thành bản nháp, máy tự soát giá, ngày và những tên cần ẩn. Người duyệt so với file gốc rồi mới nhập, và luôn nhập dạng <b>nháp</b>: AI không bao giờ tự đăng lên web.
          </p>
        </div>
        {ready && (
          <div className="rounded-xl border border-border bg-card px-4 py-3 text-sm">
            <p className="text-muted-foreground">Chi phí AI tháng này</p>
            <p className={budget.exhausted ? 'font-bold text-destructive' : 'font-bold text-foreground'}>
              {budget.spent.toFixed(2)} / {budget.budget} USD
            </p>
            <p className="text-xs text-muted-foreground">Mô hình: {model}</p>
          </div>
        )}
      </div>

      {!ready ? (
        <p className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          Nhập bằng AI chưa được bật trên cơ sở dữ liệu này (cần chạy migration 0046, policies 0029 và seed 0046). Sau khi chủ web nhắn &quot;deploy&quot;, trang này sẽ hoạt động.
        </p>
      ) : (
        <>
          {!configured && (
            <div className="flex gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
              <KeyRound className="mt-0.5 size-5 shrink-0" />
              <p>
                Máy chủ chưa có khóa Claude API nên chưa tải file được. Chủ dự án tự tạo khóa trong Claude Console và dán vào máy chủ theo file hướng dẫn <b>docs/ai-import/cai-khoa-claude-api.md</b> (không gửi khóa qua chat).
              </p>
            </div>
          )}
          {configured && breaker.open && breaker.error && (
            <div className="flex gap-3 rounded-xl border border-orange-300 bg-orange-50 p-4 text-sm text-orange-950" role="status">
              <PauseCircle className="mt-0.5 size-5 shrink-0" />
              <div className="space-y-2">
                <p className="font-semibold">Tạm dừng nhận file mới từ {time(breaker.since)}: {aiErrorLabel(breaker.error).replace(/^./, (c) => c.toLowerCase())}, không phải lỗi file.</p>
                {canApprove && <p>{breaker.error.message}</p>}
                <p>{aiErrorHint(breaker.error, canApprove)}</p>
                {canApprove && <ConnectionCheckButton />}
              </div>
            </div>
          )}
          {canRun && configured && !budget.exhausted && !breaker.open && <AiImportUploadForm canApprove={canApprove} defaultType={defaultType} />}
          {budget.exhausted && (
            <p className="flex gap-2 rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
              <AlertTriangle className="size-5 shrink-0" /> Đã dùng hết hạn mức AI tháng này. Việc mới sẽ mở lại đầu tháng sau, hoặc khi chủ dự án nâng hạn mức.
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-foreground">
              Các lần nhập {canApprove && waiting > 0 && <span className="ml-2 rounded-full bg-mv-journey-blue px-2.5 py-0.5 text-xs text-white">{waiting} chờ duyệt</span>}
            </h2>
            <Link href="/admin/nhap-ai/do-chinh-xac" className="text-sm font-semibold text-mv-journey-blue hover:underline">
              Đo độ chính xác so với tour đã nhập tay →
            </Link>
          </div>
          {jobs.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">Chưa có lần nhập nào.</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border bg-card">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="bg-secondary/60 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5">Lúc tải</th>
                    <th className="px-4 py-2.5">File</th>
                    <th className="px-4 py-2.5">Kết quả</th>
                    <th className="px-4 py-2.5">Cờ</th>
                    <th className="px-4 py-2.5 text-right">Chi phí</th>
                    <th className="px-4 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {jobs.map((job) => {
                    const flags = job.checks?.flags ?? job.hotelChecks?.flags ?? programChecksOf(job)?.flags
                    const c = flags ? countFlags(flags) : null
                    const names =
                      job.productType === 'hotel'
                        ? ((job.hotelReviewed ?? job.hotelExtraction)?.hotels.map((h) => h.name) ?? [])
                        : isProgramProduct(job.productType)
                          ? (programChecksOf(job)?.rawItems.map((p) => p.content.title) ?? [])
                          : ((job.reviewedExtraction ?? job.extraction)?.tours.map((t) => t.name) ?? [])
                    return (
                      <tr key={job.id} className="align-top">
                        <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{time(job.createdAt)}</td>
                        <td className="px-4 py-3">
                          <span className={`mb-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${PRODUCT_TONE[job.productType]}`}>
                            {AI_PRODUCT_LABEL[job.productType]}
                          </span>
                          {job.options.websiteUrl && (
                            <p className="flex items-center gap-1.5 text-foreground">
                              <Globe className="size-3.5 shrink-0 text-muted-foreground" />
                              <span className="line-clamp-1 break-all">{job.options.websiteUrl}</span>
                            </p>
                          )}
                          {job.sourceFiles.map((f) => (
                            <p key={f.path} className="flex items-center gap-1.5 text-foreground">
                              <FileText className="size-3.5 shrink-0 text-muted-foreground" />
                              <span className="line-clamp-1 break-all">{f.name}</span>
                            </p>
                          ))}
                          {names.length > 0 && <p className="mt-1 text-xs text-muted-foreground">→ {names.join(' · ')}</p>}
                        </td>
                        <td className="px-4 py-3">
                          <JobStatusBadge status={job.status} error={job.errorInfo} />
                          {job.status === 'failed' && job.errorInfo && (
                            <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                              {job.errorInfo.category === 'config' && !canApprove ? 'Không phải lỗi file. File đã lưu, chưa bị tính phí.' : job.error}
                            </p>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          {c ? (
                            <span className="inline-flex gap-2 text-xs font-semibold">
                              <span className="rounded bg-red-100 px-1.5 py-0.5 text-red-700">{c.red} đỏ</span>
                              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-800">{c.yellow} vàng</span>
                            </span>
                          ) : job.status === 'imported' ? (
                            <CheckCircle2 className="size-4 text-emerald-600" />
                          ) : null}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right text-muted-foreground">{job.costUsd > 0 ? `${job.costUsd.toFixed(3)} USD` : ''}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <Link href={`/admin/nhap-ai/${job.id}`} className="font-semibold text-mv-journey-blue hover:underline">
                            {job.status === 'ready' && canApprove ? 'Duyệt' : 'Xem'}
                          </Link>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  )
}
