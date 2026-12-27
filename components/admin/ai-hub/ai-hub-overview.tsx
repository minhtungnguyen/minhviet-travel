import Link from 'next/link'
import { ArrowRight, BrainCircuit, CheckCircle2, ChevronRight, Clock3, KeyRound, ShieldCheck } from 'lucide-react'
import type { MonthCost } from '@/lib/ai-hub/overview'
import type { AiCapability } from '@/lib/ai-hub/capabilities'
import { foldTeam, type CoreProductCard, type LogEntry, type Punctuality, type TeamRow, type WaitingGroup } from '@/lib/ai-hub/control-room'
import { ALL_AI, switchOf, type AiSwitchBoard } from '@/lib/ai-hub/switch-rules'
import { StopAll, WorkerSwitch } from '@/components/admin/ai-hub/ai-switches'
import { AiKpiTable } from '@/components/admin/ai-hub/ai-kpi-table'
import type { KpiTable } from '@/lib/ai-hub/kpi'
import { cn } from '@/lib/utils'

export type JobRow = { key: string; name: string; detail: string; schedule: string; lastRun: string | null; state: Punctuality }
type Props = {
  switches: AiSwitchBoard
  /** Holds ai_hub.control and migration 0059 is applied. */
  canControl: boolean
  configured: boolean
  model: string
  /** Every AI, also those this person may not open: the limit is shared. */
  cost: { spent: number; limit: number }
  capEnvs: string[]
  months: MonthCost[]
  kpi: KpiTable
  team: TeamRow[]
  products: CoreProductCard[]
  waiting: WaitingGroup[]
  jobs: JobRow[]
  log: LogEntry[]
  capabilities: AiCapability[]
}

const usd = (v: number) => `${v.toFixed(2)} USD`
const dayVn = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit' })
const hourVn = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit' })
const when = (iso: string | null) => (iso ? `${hourVn.format(new Date(iso))} · ${dayVn.format(new Date(iso)).replace('-', '/')}` : 'chưa có')

const TONE: Record<Punctuality['tone'], string> = {
  ok: 'bg-emerald-100 text-emerald-800',
  bad: 'bg-red-100 text-red-700',
  none: 'bg-slate-100 text-slate-700',
}
const PRODUCT_BAR: Record<string, string> = { group_tour: 'bg-sky-500', flight: 'bg-indigo-500', hotel: 'bg-emerald-500', mice: 'bg-amber-500' }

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

function Panel({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="min-w-0 rounded-xl border border-border bg-card p-5 shadow-sm">
      <h2 className="font-display text-lg font-bold text-foreground">{title}</h2>
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
      <div className="mt-3">{children}</div>
    </section>
  )
}

function Badge({ state }: { state: Punctuality }) {
  return <span className={cn('inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold', TONE[state.tone])}>{state.label}</span>
}

function TeamList({ rows, switches, canControl }: { rows: TeamRow[] } & Pick<Props, 'switches' | 'canControl'>) {
  return (
    <ul className="divide-y divide-border">
      {rows.map((r) => (
        <li key={r.key} className="grid gap-x-4 gap-y-1.5 py-3 md:grid-cols-[minmax(0,1fr)_11rem_9rem_13rem] md:items-center">
          <div className="min-w-0">
            <Link href={r.href} className="text-sm font-semibold text-foreground hover:underline">
              {r.name}
            </Link>
            <p className="text-xs text-muted-foreground">{r.duty}</p>
          </div>
          <div className="text-xs text-muted-foreground">
            <Badge state={r.state} />
            <p className="mt-1">
              {r.schedule} · gần nhất {when(r.lastRun)}
            </p>
          </div>
          <p className={cn('text-xs', r.nearCap ? 'font-semibold text-amber-700' : 'text-muted-foreground')}>
            Tháng này {r.spentUsd.toFixed(2)} / {r.capUsd} USD
          </p>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs md:justify-end">
            {r.failed > 0 && <span className="rounded-full bg-red-100 px-2 py-0.5 font-semibold text-red-700">{r.failed} lỗi</span>}
            {r.waiting > 0 && <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-900">{r.waiting} chờ duyệt</span>}
            {r.offSwitchHref && (
              <Link href={r.offSwitchHref} className="font-semibold text-mv-journey-blue hover:underline">
                Lịch tự chạy
              </Link>
            )}
            {canControl && <WorkerSwitch aiKey={r.key} name={r.name} on={switchOf(switches, r.key)?.on !== false} />}
          </div>
          {switchOf(switches, r.key)?.on === false && <p className="text-xs text-red-700 md:col-span-4">Đang tắt{switchOf(switches, r.key)?.reason ? `: ${switchOf(switches, r.key)?.reason}` : ''}</p>}
        </li>
      ))}
    </ul>
  )
}

function ProductCard({ p }: { p: CoreProductCard }) {
  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <span aria-hidden className={cn('h-1.5', PRODUCT_BAR[p.area])} />
      <div className="flex grow flex-col p-4">
        <h3 className="font-semibold text-foreground">{p.name}</h3>
        <ul className="mt-2 grow space-y-2 text-sm">
          {p.workers.map((w) => (
            <li key={w.key}>
              <p className="text-muted-foreground">
                {w.name}
                {w.plan && <span className="text-xs"> · {w.plan}</span>}
              </p>
              <p className="font-semibold text-foreground">
                {w.published} đã dùng · <span className={w.waiting ? 'text-amber-700' : undefined}>{w.waiting} chờ duyệt</span>
              </p>
            </li>
          ))}
          {p.more > 0 && <li className="text-xs text-muted-foreground">và {p.more} AI khác</li>}
        </ul>
        <Link href={p.action.href} className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-mv-journey-blue hover:underline">
          {p.action.label} <ArrowRight className="size-4" />
        </Link>
      </div>
    </div>
  )
}

function WaitingList({ group: g }: { group: WaitingGroup }) {
  return (
    <div>
      <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
        {g.label} <span className="rounded-full bg-amber-100 px-2 text-xs text-amber-900">{g.items.length}</span>
      </p>
      <ul className="mt-1">
        {g.items.slice(0, 4).map((i) => (
          <li key={i.key}>
            <Link href={i.href} className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-sm text-foreground hover:bg-secondary">
              <span className="line-clamp-2 min-w-0 break-words">{i.title}</span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
      {g.items.length > 4 && (
        <Link href={g.href} className="ml-2 text-xs font-semibold text-mv-journey-blue hover:underline">
          Xem cả {g.items.length}
        </Link>
      )}
    </div>
  )
}

export function AiHubOverviewView({ switches, canControl, configured, model, cost, capEnvs, months, kpi, team, products, waiting, jobs, log, capabilities }: Props) {
  const usedPct = Math.round((cost.spent / cost.limit) * 100)
  const maxMonth = Math.max(0.0001, ...months.map((m) => m.costUsd))
  const waitingCount = waiting.reduce((n, g) => n + g.items.length, 0)
  const failed = team.reduce((n, r) => n + r.failed, 0)
  const late = [...team, ...jobs].filter((r) => r.state.late).length
  const { shown, folded } = foldTeam(team)
  const main = switchOf(switches, ALL_AI)
  const stopped = main?.on === false

  return (
    <div className="max-w-6xl space-y-6">
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#4a1d6e] via-[#6b2a9a] to-[#1e4fa8] px-6 py-7 text-white shadow-lg sm:px-8">
        <div aria-hidden className="pointer-events-none absolute -top-16 -right-10 size-56 rounded-full bg-fuchsia-400/25 blur-2xl" />
        <p className="relative flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-fuchsia-200">
          <BrainCircuit className="size-4" /> AI Hub
        </p>
        <h1 className="relative mt-1.5 font-display text-2xl font-bold sm:text-3xl">Phòng điều hành AI</h1>
        <p className="relative mt-2 max-w-3xl text-sm text-white/90">
          Một màn hình cho mọi AI: đang làm gì, tốn bao nhiêu, có chạy đúng giờ không và việc nào chờ người duyệt. AI chỉ soạn nháp; mọi thứ lên web hoặc gửi cho khách đều qua
          người duyệt.
        </p>
      </section>

      {(stopped || canControl) && (
        <section className={cn('flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4', stopped ? 'border-red-300 bg-red-50' : 'border-border bg-card')}>
          <div className="min-w-0">
            <p className={cn('font-semibold', stopped ? 'text-red-800' : 'text-foreground')}>{stopped ? 'Tất cả AI đang dừng' : 'AI đang được phép chạy'}</p>
            <p className={cn('text-sm', stopped ? 'text-red-800' : 'text-muted-foreground')}>
              {stopped ? `${main.reason ? `Lý do: ${main.reason}. ` : ''}Dừng từ ${when(main.updatedAt)}.` : 'Cần dừng gấp thì bấm nút bên cạnh. Bật lại thì AI nào đang tắt riêng vẫn tắt.'}
            </p>
          </div>
          {canControl && <StopAll stopped={stopped} />}
        </section>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Chi phí AI tháng này" value={usd(cost.spent)} hint={`${usedPct}% của ${cost.limit} USD dùng chung cho mọi AI`} tone={usedPct >= 100 ? 'danger' : usedPct >= 80 ? 'warn' : 'default'} />
        <Stat label="Chờ người duyệt" value={String(waitingCount)} hint={waitingCount ? 'Xem danh sách bên dưới' : 'Không còn việc nào chờ'} tone={waitingCount ? 'warn' : 'default'} />
        <Stat label="Lỗi 7 ngày gần đây" value={String(failed)} hint={failed ? 'AI có lỗi nằm đầu bảng Đội ngũ AI' : 'Không có lỗi'} tone={failed ? 'warn' : 'default'} />
        <Stat label="Lịch chạy trễ" value={String(late)} hint={late ? 'Trễ quá 30 phút hoặc lỡ 3 lượt liền' : 'Các lịch ghi nhận được đều ổn'} tone={late ? 'danger' : 'default'} />
      </div>

      <Panel title={`Đội ngũ AI (${team.length})`} note="AI nào trễ giờ, có lỗi hoặc gần hết ngân sách sẽ tự lên đầu. Giờ Việt Nam.">
        <TeamList rows={shown} switches={switches} canControl={canControl && !stopped} />
        {folded.length > 0 && (
          <details className="border-t border-border pt-2">
            <summary className="cursor-pointer py-1 text-sm font-semibold text-mv-journey-blue">Xem thêm {folded.length} AI đang chạy ổn</summary>
            <TeamList rows={folded} switches={switches} canControl={canControl && !stopped} />
          </details>
        )}
      </Panel>

      <Panel title={`Hiệu quả từng AI, ${kpi.days} ngày gần đây`} note="Chỉ tính phần việc anh/chị được xem.">
        <AiKpiTable kpi={kpi} />
      </Panel>

      <section>
        <h2 className="mb-3 font-display text-lg font-bold text-foreground">Bốn sản phẩm chủ lực, tháng này</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {products.map((p) => (
            <ProductCard key={p.area} p={p} />
          ))}
        </div>
      </section>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Panel title="Chờ người duyệt">
          {waitingCount === 0 ? (
            <p className="text-sm text-muted-foreground">Không còn việc nào chờ duyệt.</p>
          ) : (
            <div className="space-y-4">
              {waiting.map((g) => (
                <WaitingList key={g.key} group={g} />
              ))}
            </div>
          )}
        </Panel>

        <div className="min-w-0 space-y-4">
          <Panel title="Nhật ký gần đây">
            {log.length === 0 ? (
              <p className="text-sm text-muted-foreground">Chưa có lượt chạy nào.</p>
            ) : (
              <ul>
                {log.map((l) => (
                  <li key={l.key}>
                    <Link href={l.href} className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-secondary">
                      <span className="whitespace-nowrap tabular-nums text-muted-foreground">{when(l.at)}</span>
                      <span className={cn('break-words', l.bad ? 'text-destructive' : 'text-foreground')}>{l.text}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Lịch tự động khác" note="Máy chạy theo giờ, không dùng AI nên không tốn tiền AI.">
            <ul className="divide-y divide-border">
              {jobs.map((j) => (
                <li key={j.key} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">{j.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {j.schedule} · gần nhất {when(j.lastRun)}
                    </p>
                  </div>
                  <span className="shrink-0">
                    <Badge state={j.state} />
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <h2 className="font-display text-lg font-bold text-foreground">Chi phí AI 6 tháng gần nhất</h2>
          <p className="text-xs text-muted-foreground">Tính theo giờ Việt Nam, gồm cả lượt chưa thành công.</p>
          <ul className="mt-4 space-y-2.5">
            {months.map((m) => (
              <li key={m.month} className="grid grid-cols-[7.5rem_1fr_6.5rem] items-center gap-3 text-sm">
                <span className="text-muted-foreground">{m.label}</span>
                <span className="h-2.5 overflow-hidden rounded-full bg-secondary">
                  <span className="block h-full rounded-full bg-fuchsia-500" style={{ width: `${m.costUsd > 0 ? Math.max(4, (m.costUsd / maxMonth) * 100) : 0}%` }} />
                </span>
                <span className="text-right font-semibold tabular-nums text-foreground">
                  {usd(m.costUsd)}
                  <span className="block text-[11px] font-normal text-muted-foreground">{m.jobs} lượt chạy</span>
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
            <p className="flex gap-2 rounded-lg bg-secondary/60 p-3 text-xs text-muted-foreground">
            <ShieldCheck className="size-4 shrink-0 text-mv-journey-blue" />
            <span className="min-w-0 break-words">
            Khóa API và trần chi phí đặt trên máy chủ (biến môi trường), không lưu trong Admin. Đổi trần của từng AI: {capEnvs.join(', ')}. Mức dùng chung hiển thị ở đây: AI_SHARED_MONTHLY_LIMIT_USD.
            </span>
          </p>
        </section>
      </div>

      <section>
        <h2 className="mb-3 font-display text-lg font-bold text-foreground">AI và phần việc sẽ xây tiếp</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {capabilities.map((c) => (
            <div key={c.key} className="rounded-xl border border-dashed border-border bg-white/60 p-4">
              <div className="flex items-start justify-between gap-3">
                <p className="flex items-center gap-2 font-semibold text-foreground">
                  <Clock3 className="size-4 text-muted-foreground" /> {c.name}
                </p>
                <span className="shrink-0 rounded-full border border-border px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">Chưa xây · bước {c.step}</span>
              </div>
              <p className="mt-1.5 text-sm text-muted-foreground">{c.purpose}</p>
              {c.dependsOn && <p className="mt-2 text-xs text-muted-foreground">Cần có trước: {c.dependsOn}</p>}
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
