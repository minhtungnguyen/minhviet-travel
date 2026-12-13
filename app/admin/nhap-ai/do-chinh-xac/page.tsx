import type { Metadata } from 'next'
import Link from 'next/link'
import type { SupabaseClient } from '@supabase/supabase-js'
import { ArrowLeft } from 'lucide-react'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { loadGroupTourAdmin } from '@/app/admin/tour-ghep/load'
import { listJobs } from '@/lib/ai-import/jobs'
import { importTourSchema } from '@/lib/group-tours/import-format'
import { bestMatch, compareWithExisting } from '@/lib/ai-import/group-tours/compare'
import { countFlags } from '@/lib/ai-import/group-tours/checks'
import { summarizeAccuracy, type AccuracyRow } from '@/lib/ai-import/group-tours/accuracy'

export const metadata: Metadata = { title: 'Độ chính xác AI Import | Minh Việt Travel Admin' }
export const dynamic = 'force-dynamic'

/**
 * Accuracy test (owner request 10/12/2026): upload the files of the 18 tours
 * that were entered by hand, then this page compares each AI draft with the
 * hand-entered tour (the answer key). Nothing is imported by this page.
 */
export default async function AiImportAccuracyPage() {
  const actor = await resolveActor()
  if (!hasPermission(actor, 'ai_import.run') && !hasPermission(actor, 'ai_import.approve')) return <AdminUnauthorized />
  if (!hasPermission(actor, 'group_tour.read')) return <AdminUnauthorized />
  const { jobs, ready } = await listJobs((await getServerSupabaseClient()) as unknown as SupabaseClient)
  const { service, websiteId } = await loadGroupTourAdmin()
  const existing = websiteId ? await service.listForAdmin(actor, websiteId).catch(() => []) : []

  const rows: AccuracyRow[] = []
  for (const job of jobs) {
    const extraction = job.reviewedExtraction ?? job.extraction
    if (!extraction || !job.checks) continue
    job.checks.rawTours.forEach((raw, index) => {
      const parsed = importTourSchema.safeParse(raw)
      const flags = countFlags(job.checks!.flags.filter((f) => f.tour === index))
      if (!parsed.success) {
        rows.push({ jobId: job.id, files: job.sourceFiles.map((f) => f.name).join(', '), draftName: String(raw.name ?? '?'), expectedName: null, comparison: null, red: flags.red, yellow: flags.yellow, costUsd: job.costUsd })
        return
      }
      const target = bestMatch(parsed.data, existing)
      rows.push({
        jobId: job.id,
        files: job.sourceFiles.map((f) => f.name).join(', '),
        draftName: parsed.data.name,
        expectedName: target?.name ?? null,
        comparison: target ? compareWithExisting(parsed.data, target) : null,
        red: flags.red,
        yellow: flags.yellow,
        costUsd: index === 0 ? job.costUsd : 0,
      })
    })
  }
  const summary = summarizeAccuracy(rows)

  return (
    <div className="max-w-6xl space-y-6">
      <Link href="/admin/nhap-ai" className="inline-flex items-center gap-1 text-sm font-semibold text-mv-journey-blue hover:underline">
        <ArrowLeft className="size-4" /> Danh sách nhập bằng AI
      </Link>
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">Đo độ chính xác của AI</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Mỗi bản nháp AI được so với tour đã nhập tay giống nhất (cùng loại, tên gần nhất). Dùng để thử: tải lại file gốc của các tour đã có, rồi xem ở đây. Trang này không nhập gì; các bản thử nên bấm <b>Từ chối</b> để khỏi tạo tour trùng.
        </p>
      </div>
      {!ready ? (
        <p className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">Chưa bật Nhập bằng AI trên cơ sở dữ liệu này.</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-4">
            {[
              ['Tour đã so', `${summary.compared} / ${rows.length}`],
              ['Ngày khởi hành đúng', summary.datesExpected ? `${summary.datesMatched}/${summary.datesExpected} (${Math.round((summary.datesMatched / summary.datesExpected) * 100)}%)` : '—'],
              ['Giá người lớn đúng', summary.pricesCompared ? `${summary.pricesMatched}/${summary.pricesCompared} (${Math.round((summary.pricesMatched / summary.pricesCompared) * 100)}%)` : '—'],
              ['Chi phí', `${summary.costUsd.toFixed(2)} USD`],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-border bg-card p-4">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="font-display text-xl font-bold">{value}</p>
              </div>
            ))}
          </div>
          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full min-w-[860px] text-sm">
              <thead className="bg-secondary/60 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-3 py-2">Bản nháp AI</th>
                  <th className="px-3 py-2">So với tour đã nhập tay</th>
                  <th className="px-3 py-2">Khớp</th>
                  <th className="px-3 py-2">Ngày</th>
                  <th className="px-3 py-2">Giá</th>
                  <th className="px-3 py-2">Chỗ lệch</th>
                  <th className="px-3 py-2">Cờ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r, i) => (
                  <tr key={`${r.jobId}-${i}`} className="align-top">
                    <td className="px-3 py-2">
                      <Link href={`/admin/nhap-ai/${r.jobId}`} className="font-semibold text-mv-journey-blue hover:underline">
                        {r.draftName}
                      </Link>
                      <p className="text-xs text-muted-foreground">{r.files}</p>
                    </td>
                    <td className="px-3 py-2">{r.expectedName ?? <span className="text-muted-foreground">Không tìm thấy tour tương ứng</span>}</td>
                    <td className="px-3 py-2 font-semibold">{r.comparison ? `${Math.round(r.comparison.score * 100)}%` : '—'}</td>
                    <td className="whitespace-nowrap px-3 py-2">{r.comparison ? `${r.comparison.dates.matched}/${r.comparison.dates.expected}` : '—'}</td>
                    <td className="whitespace-nowrap px-3 py-2">{r.comparison ? `${r.comparison.prices.matched}/${r.comparison.prices.compared}` : '—'}</td>
                    <td className="px-3 py-2 text-xs">
                      {r.comparison
                        ?.rows.filter((x) => !x.ok)
                        .map((x) => (
                          <p key={x.field}>
                            <b>{x.field}:</b> đúng {x.expected}, AI {x.got}
                          </p>
                        ))}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-xs">
                      {r.red} đỏ · {r.yellow} vàng
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
