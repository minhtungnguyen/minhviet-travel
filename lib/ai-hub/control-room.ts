import type { ProductArea } from '@/lib/ai-marketing/config'
import type { AiWorker, Schedule } from '@/lib/ai-hub/registry'
import { vietnamMonthKey } from '@/lib/ai-hub/overview'

/**
 * Phòng điều hành AI: the pure rules behind AI Hub › Tổng quan. Works on any
 * number of AIs; knows none of them by name. Client-safe, no database.
 */

/** One piece of work, in the same shape whichever AI did it. */
export type WorkerRun = {
  id: string
  product: ProductArea | null
  /** waiting = a person must decide; published = decided and in use; closed = nothing left to do. */
  state: 'running' | 'waiting' | 'published' | 'closed' | 'failed'
  /** Started by the schedule, not by a person. */
  auto: boolean
  createdAt: string
  finishedAt: string
  costUsd: number
  title: string
  /** Sentence for the log; '' keeps the run out of it. */
  log: string
  href: string
  /** Minutes somebody waited until a person decided (KPI, see WorkerReport.waitedFor). */
  waitedMin?: number | null
  /** For the KPI when `state` does not tell: `none` = nothing to judge (no news found), `used` = was in use, now taken down. */
  outcome?: 'used' | 'none'
}

export type WorkerReport = {
  /** Newest first. */
  runs: WorkerRun[]
  /** false = its automatic run is switched off. */
  autoRun: boolean
  /** Work planned per product, e.g. "8 bài/tuần". */
  plan?: Partial<Record<ProductArea, string>>
  /** What `waitedMin` measures, e.g. "chờ duyệt". */
  waitedFor?: string
  /** `runs` holds at most this many. */
  readLimit?: number
}

export type WorkerSpend = { spentUsd: number; capUsd: number }
/** `report` null = this person may not see that AI: it is left out, never shown as 0. */
export type WorkerInput = { worker: AiWorker; report: WorkerReport | null; spend: WorkerSpend; /** Switched off, alone or with every AI. */ off?: boolean }

const DAY_MS = 86_400_000

// ---------------------------------------------------------------------------
// Schedules

export type Punctuality = { tone: 'ok' | 'bad' | 'none'; label: string; late: boolean }

const GRACE_MIN = 30
const UNKNOWN: Punctuality = { tone: 'none', label: 'Chưa ghi nhận lần chạy', late: false }

export function duration(minutes: number): string {
  const total = Math.round(minutes)
  const h = Math.floor(total / 60)
  const m = total % 60
  if (h === 0) return `${m} phút`
  return m === 0 ? `${h} giờ` : `${h} giờ ${m} phút`
}

/**
 * A job due once a day at `at` (Việt Nam time), judged on the newest slot
 * whose 30 minutes of grace are over. Takes the FIRST run after the slot: the
 * later second trigger (GitHub) must not make an on-time run look late.
 */
export function dailyPunctuality(runs: string[], at: string, now = new Date()): Punctuality {
  const times = runs.map((r) => Date.parse(r)).filter((t) => !Number.isNaN(t))
  if (times.length === 0) return UNKNOWN
  const [hour, minute] = at.split(':').map(Number)
  const vn = new Date(now.getTime() + 7 * 3600_000)
  let slot = Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate(), hour, minute) - 7 * 3600_000
  const ranThisSlot = slot <= now.getTime() && times.some((t) => t >= slot)
  if (!ranThisSlot && slot + GRACE_MIN * 60_000 > now.getTime()) slot -= DAY_MS
  const after = times.filter((t) => t >= slot)
  if (after.length === 0) return { tone: 'bad', label: 'Chưa chạy lượt gần nhất', late: true }
  const lateBy = (Math.min(...after) - slot) / 60_000
  if (lateBy > GRACE_MIN) return { tone: 'bad', label: `Trễ ${duration(lateBy)}`, late: true }
  return { tone: 'ok', label: 'Đúng giờ', late: false }
}

/** A job due every `every` minutes: late once three turns were missed. */
export function intervalPunctuality(lastRun: string | null, every: number, now = new Date()): Punctuality {
  if (!lastRun || Number.isNaN(Date.parse(lastRun))) return UNKNOWN
  const age = (now.getTime() - Date.parse(lastRun)) / 60_000
  if (age > every * 3) return { tone: 'bad', label: `Đã ${duration(age)} chưa chạy`, late: true }
  return { tone: 'ok', label: 'Đúng giờ', late: false }
}

export function punctuality(s: Pick<Schedule, 'at' | 'every'>, runs: string[], now = new Date()): Punctuality {
  return s.at ? dailyPunctuality(runs, s.at, now) : intervalPunctuality(runs[0] ?? null, s.every ?? 15, now)
}

export const scheduleText = (s: Pick<Schedule, 'at' | 'every'>) => (s.at ? `${s.at} mỗi ngày` : `${s.every} phút một lần`)

// ---------------------------------------------------------------------------
// The team table

export type TeamRow = {
  key: string
  name: string
  duty: string
  href: string
  schedule: string
  lastRun: string | null
  state: Punctuality
  spentUsd: number
  capUsd: number
  /** 80% of its own cap is used. */
  nearCap: boolean
  waiting: number
  failed: number
  offSwitchHref: string | null
  /** Late, failing, or near its cap: shown first, never folded away. */
  attention: boolean
}

/** Failed runs of the last 7 days: older ones no longer need anybody. */
export const recentFailures = (runs: WorkerRun[], now = new Date()) => runs.filter((r) => r.state === 'failed' && Date.parse(r.createdAt) > now.getTime() - 7 * DAY_MS)

/** Every AI the person may see, the ones that need somebody first. */
export function teamRows(inputs: WorkerInput[], schedules: Schedule[], now = new Date()): TeamRow[] {
  const rows = inputs.flatMap(({ worker: w, report, spend, off }): TeamRow[] => {
    if (!report) return []
    const schedule = schedules.find((s) => s.key === w.schedule)
    const timed = schedule ? report.runs.filter((r) => r.auto) : report.runs
    let state: Punctuality = { tone: 'none', label: 'Chạy khi có người bấm', late: false }
    if (off) state = { tone: 'none', label: 'Đang tắt', late: false }
    else if (schedule && !report.autoRun) state = { tone: 'none', label: 'Đang tắt chạy tự động', late: false }
    else if (schedule) {
      state = punctuality(schedule, timed.map((r) => r.createdAt), now)
      // An AI may rightly find nothing to do that day, so a missing run is grey, not red.
      if (state.late && !state.label.startsWith('Trễ')) state = { tone: 'none', label: 'Lượt gần nhất không có việc', late: false }
    }
    const failed = recentFailures(report.runs, now).length
    const nearCap = spend.spentUsd >= spend.capUsd * 0.8
    return [
      {
        key: w.key,
        name: w.name,
        duty: w.duty,
        href: w.href,
        schedule: schedule ? scheduleText(schedule) : 'Khi có người bấm',
        lastRun: timed[0]?.createdAt ?? null,
        state,
        ...spend,
        nearCap,
        waiting: report.runs.filter((r) => r.state === 'waiting').length,
        failed,
        offSwitchHref: w.offSwitchHref,
        attention: state.late || failed > 0 || nearCap,
      },
    ]
  })
  return rows.sort((a, b) => Number(b.attention) - Number(a.attention) || b.waiting - a.waiting)
}

/** With many AIs the quiet ones fold away, so the screen stays one look long. */
export function foldTeam(rows: TeamRow[], limit = 8): { shown: TeamRow[]; folded: TeamRow[] } {
  if (rows.length <= limit) return { shown: rows, folded: [] }
  const shown = Math.max(limit, rows.filter((r) => r.attention).length)
  return { shown: rows.slice(0, shown), folded: rows.slice(shown) }
}

// ---------------------------------------------------------------------------
// The four core products

export const CORE_PRODUCTS = [
  { area: 'group_tour', name: 'Tour ghép', href: '/admin/tour-ghep', open: 'Mở tour ghép' },
  { area: 'flight', name: 'Vé máy bay', href: '/admin/noi-dung/ve-may-bay', open: 'Mở trang vé máy bay' },
  { area: 'hotel', name: 'Khách sạn & Resort', href: '/admin/showroom', open: 'Mở khách sạn' },
  { area: 'mice', name: 'Tour đoàn (MICE)', href: '/admin/tour-doan', open: 'Mở tour đoàn' },
] as const satisfies readonly { area: ProductArea; name: string; href: string; open: string }[]

export type CoreProductCard = {
  area: ProductArea
  name: string
  /** One line per AI working for this product, the busiest first. */
  workers: { key: string; name: string; published: number; waiting: number; plan: string }[]
  /** AIs left out to keep the card short. */
  more: number
  action: { label: string; href: string }
}

export function coreProductCards(inputs: WorkerInput[], now = new Date(), limit = 3): CoreProductCard[] {
  const month = vietnamMonthKey(now.toISOString())
  return CORE_PRODUCTS.map((p) => {
    const seen = inputs.flatMap(({ worker, report }) => (report && (worker.products.length === 0 || worker.products.includes(p.area)) ? [{ worker, report, runs: report.runs.filter((r) => r.product === p.area) }] : []))
    const waiting = seen.flatMap((s) => s.runs.filter((r) => r.state === 'waiting').map((r) => ({ run: r, worker: s.worker })))
    const first = waiting[0]
    const workers = seen
      .map(({ worker, report, runs }) => ({
        key: worker.key,
        name: worker.name,
        published: runs.filter((r) => r.state === 'published' && vietnamMonthKey(r.createdAt) === month).length,
        waiting: runs.filter((r) => r.state === 'waiting').length,
        plan: report.plan?.[p.area] ?? '',
      }))
      .sort((a, b) => b.waiting - a.waiting || b.published - a.published)
    return {
      area: p.area,
      name: p.name,
      workers: workers.slice(0, limit),
      more: Math.max(0, workers.length - limit),
      action: first ? { label: `Duyệt ${waiting.length} việc`, href: waiting.length === 1 ? first.run.href : first.worker.href } : { label: p.open, href: p.href },
    }
  })
}

// ---------------------------------------------------------------------------
// Waiting list and log

export type WaitingGroup = { key: string; label: string; href: string; items: { key: string; title: string; href: string }[] }

export function waitingGroups(inputs: WorkerInput[]): WaitingGroup[] {
  return inputs.flatMap(({ worker: w, report }) => {
    const items = (report?.runs ?? []).filter((r) => r.state === 'waiting').map((r) => ({ key: r.id, title: r.title, href: r.href }))
    return items.length ? [{ key: w.key, label: w.waitingLabel, href: w.href, items }] : []
  })
}

export type LogEntry = { key: string; at: string; text: string; bad: boolean; href: string }

/** Newest work of every AI, for "Nhật ký gần đây". */
export function recentLog(inputs: WorkerInput[], limit = 8): LogEntry[] {
  return inputs
    .flatMap(({ worker, report }) => (report?.runs ?? []).filter((r) => r.log).map((r) => ({ key: `${worker.key}-${r.id}`, at: r.finishedAt || r.createdAt, text: r.log, bad: r.state === 'failed', href: r.href })))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, limit)
}
