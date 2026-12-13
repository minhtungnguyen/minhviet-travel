import Link from 'next/link'
import { ArrowRight, BrainCircuit, CheckCircle2, Clock3, KeyRound, ShieldCheck, Sparkles } from 'lucide-react'
import type { AiHubOverview } from '@/lib/ai-hub/overview'
import type { AiCapability } from '@/lib/ai-hub/capabilities'

type Props = {
  ready: boolean
  configured: boolean
  model: string
  budget: { spent: number; budget: number; left: number; exhausted: boolean }
  overview: AiHubOverview
  capabilities: AiCapability[]
  canApprove: boolean
}

const usd = (v: number) => `${v.toFixed(2)} USD`

function Stat({ label, value, hint, tone = 'default' }: { label: string; value: string; hint?: string; tone?: 'default' | 'warn' | 'danger' }) {
  const color = tone === 'danger' ? 'text-destructive' : tone === 'warn' ? 'text-amber-700' : 'text-foreground'
  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={`mt-1 font-display text-2xl font-bold ${color}`}>{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

export function AiHubOverviewView({ ready, configured, model, budget, overview, capabilities, canApprove }: Props) {
  const usedPct = budget.budget > 0 ? Math.min(100, Math.round((budget.spent / budget.budget) * 100)) : 0
  const maxMonth = Math.max(0.0001, ...overview.months.map((m) => m.costUsd))
  const running = overview.byStatus.queued + overview.byStatus.processing

  return (
    <div className="max-w-6xl space-y-8">
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#4a1d6e] via-[#6b2a9a] to-[#1e4fa8] px-6 py-7 text-white shadow-lg sm:px-8">
        <div aria-hidden className="pointer-events-none absolute -top-16 -right-10 size-56 rounded-full bg-fuchsia-400/25 blur-2xl" />
        <p className="relative flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-fuchsia-200">
          <BrainCircuit className="size-4" /> AI Hub
        </p>
        <h1 className="relative mt-1.5 font-display text-2xl font-bold sm:text-3xl">Phòng điều phối AI</h1>
        <p className="relative mt-2 max-w-3xl text-sm text-white/90">
          Nơi theo dõi AI đang làm gì, tốn bao nhiêu và việc nào chờ người duyệt. AI chỉ soạn nháp và gợi ý; mọi thứ lên web hoặc gửi cho khách đều qua người duyệt.
          Nút AI trong từng nghiệp vụ (ví dụ <b>Tour ghép › Nhập bằng AI</b>) dùng chung hàng chờ ở đây.
        </p>
      </section>

      {!ready ? (
        <p className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          Bảng dữ liệu Nhập bằng AI chưa có trên cơ sở dữ liệu này (migration 0046), nên chưa có số liệu.
        </p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat
              label="Chi phí tháng này"
              value={usd(budget.spent)}
              hint={`Trần ${budget.budget} USD · đã dùng ${usedPct}%`}
              tone={budget.exhausted ? 'danger' : usedPct >= 80 ? 'warn' : 'default'}
            />
            <Stat label="Chờ duyệt" value={String(overview.waitingReview)} hint={canApprove ? 'Bạn có quyền duyệt' : 'Người duyệt: chủ doanh nghiệp'} tone={overview.waitingReview > 0 ? 'warn' : 'default'} />
            <Stat label="AI đang đọc" value={String(running)} hint="Lần nhập đang xếp hàng hoặc đang xử lý" />
            <Stat label="Lỗi cần xem" value={String(overview.byStatus.failed)} hint="Có thể bấm Chạy lại trong Nhập bằng AI" tone={overview.byStatus.failed > 0 ? 'warn' : 'default'} />
          </div>

          <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
            <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
              <h2 className="font-display text-lg font-bold text-foreground">Chi phí AI 6 tháng gần nhất</h2>
              <p className="text-xs text-muted-foreground">Tính theo giờ Việt Nam, từ các lần nhập bạn được xem.</p>
              <ul className="mt-4 space-y-2.5">
                {overview.months.map((m) => (
                  <li key={m.month} className="grid grid-cols-[7.5rem_1fr_6.5rem] items-center gap-3 text-sm">
                    <span className="text-muted-foreground">{m.label}</span>
                    <span className="h-2.5 overflow-hidden rounded-full bg-secondary">
                      <span className="block h-full rounded-full bg-fuchsia-500" style={{ width: `${m.costUsd > 0 ? Math.max(4, (m.costUsd / maxMonth) * 100) : 0}%` }} />
                    </span>
                    <span className="text-right font-semibold tabular-nums text-foreground">
                      {usd(m.costUsd)}
                      <span className="block text-[11px] font-normal text-muted-foreground">{m.jobs} lần nhập</span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="space-y-3 rounded-xl border border-border bg-card p-5 text-sm shadow-sm">
              <h2 className="font-display text-lg font-bold text-foreground">Cấu hình đang chạy</h2>
              <p className="flex items-center gap-2">
                {configured ? <CheckCircle2 className="size-4 text-success" /> : <KeyRound className="size-4 text-amber-600" />}
                {configured ? 'Máy chủ đã có khóa Claude API' : 'Máy chủ chưa có khóa Claude API'}
              </p>
              <p className="text-muted-foreground">
                Mô hình: <b className="text-foreground">{model}</b>
              </p>
              <p className="text-muted-foreground">
                Token 6 tháng: {overview.inputTokens.toLocaleString('vi-VN')} vào · {overview.outputTokens.toLocaleString('vi-VN')} ra
              </p>
              <p className="flex gap-2 rounded-lg bg-secondary/60 p-3 text-xs text-muted-foreground">
                <ShieldCheck className="size-4 shrink-0 text-mv-journey-blue" />
                Khóa API và trần chi phí đặt trên máy chủ (biến môi trường), không lưu trong Admin. Đổi trần: sửa AI_IMPORT_MONTHLY_BUDGET_USD theo hướng dẫn docs/ai-import/cai-khoa-claude-api.md.
              </p>
            </section>
          </div>
        </>
      )}

      <section>
        <h2 className="mb-3 font-display text-lg font-bold text-foreground">Các năng lực AI</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {capabilities.map((c) => {
            const body = (
              <>
                <div className="flex items-start justify-between gap-3">
                  <p className="flex items-center gap-2 font-semibold text-foreground">
                    {c.status === 'live' ? <Sparkles className="size-4 text-fuchsia-600" /> : <Clock3 className="size-4 text-muted-foreground" />}
                    {c.name}
                  </p>
                  <span
                    className={
                      c.status === 'live'
                        ? 'shrink-0 rounded-full bg-success/15 px-2.5 py-0.5 text-[11px] font-bold text-success'
                        : 'shrink-0 rounded-full border border-border px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground'
                    }
                  >
                    {c.status === 'live' ? c.step : `Chưa xây · bước ${c.step}`}
                  </span>
                </div>
                <p className="mt-1.5 text-sm text-muted-foreground">{c.purpose}</p>
                {c.dependsOn && <p className="mt-2 text-xs text-muted-foreground">Cần có trước: {c.dependsOn}</p>}
                {c.href && (
                  <p className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-mv-journey-blue">
                    Mở <ArrowRight className="size-4" />
                  </p>
                )}
              </>
            )
            return c.href ? (
              <Link key={c.key} href={c.href} className="rounded-xl border border-fuchsia-200 bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
                {body}
              </Link>
            ) : (
              <div key={c.key} className="rounded-xl border border-dashed border-border bg-white/60 p-4">
                {body}
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
