import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { vietnamMonthStart } from '@/lib/ai-import/job-model'
import { AiImportError } from '@/lib/ai-import/ai-error'
import { isProductArea, type ProductArea } from '@/lib/ai-marketing/config'
import type { AiSpend } from '@/lib/ai-hub/ask-claude'
import { aiWorker, workerCapUsd, type AiWorkerKey } from '@/lib/ai-hub/registry'
import { isTrial } from '@/lib/ai-hub/trial'
import type { WorkerReport, WorkerRun, WorkerSpend } from '@/lib/ai-hub/control-room'

/**
 * Sổ ghi lượt chạy chung (ai_runs, migration 0059). An AI that writes here
 * needs no reader of its own in sources.ts. Writes use the service role after
 * the caller's permission was checked; staff only read (policies/0042).
 */
const admin = () => getAdminSupabaseClient() as unknown as SupabaseClient
export type RunState = WorkerRun['state']
/** The table says "used" where the control room says "published": a sent message is not a web page. */
const toRow = (s: RunState) => (s === 'published' ? 'used' : s)
const fromRow = (s: unknown) => (s === 'used' ? 'published' : s) as RunState

export async function startRun(worker: AiWorkerKey, input: { title: string; createdBy: string | null; auto?: boolean }): Promise<string> {
  const { data, error } = await admin()
    .from('ai_runs')
    .insert({ website_id: cmsWebsiteId(), worker_key: worker, title: input.title.slice(0, 200), created_by: input.createdBy, is_auto: input.auto ?? false })
    .select('id')
    .single()
  if (error || !data) throw new Error(error?.message ?? 'Không ghi được sổ lượt chạy.')
  return (data as { id: string }).id
}

/** Adds what a call cost and, when given, moves the run on. One run may hold several calls. */
export async function updateRun(id: string, patch: { spend?: AiSpend | null; state?: RunState; title?: string; product?: ProductArea | null; error?: string | null }) {
  const db = admin()
  const row: Record<string, unknown> = {}
  if (patch.state) Object.assign(row, { status: toRow(patch.state), finished_at: patch.state === 'running' ? null : new Date().toISOString() })
  if (patch.title !== undefined) row.title = patch.title.slice(0, 200)
  if (patch.product !== undefined) row.product_area = patch.product
  if (patch.error !== undefined) row.error = patch.error?.slice(0, 2000) ?? null
  if (patch.spend) {
    const { data } = await db.from('ai_runs').select('input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, cost_usd').eq('id', id).single()
    const old = (data ?? {}) as Record<string, number | string>
    const add = (key: string, n: number) => Number(old[key] ?? 0) + n
    const { usage } = patch.spend
    Object.assign(row, {
      model: patch.spend.model.slice(0, 80),
      input_tokens: add('input_tokens', usage.inputTokens),
      output_tokens: add('output_tokens', usage.outputTokens),
      cache_read_tokens: add('cache_read_tokens', usage.cacheReadTokens),
      cache_write_tokens: add('cache_write_tokens', usage.cacheWriteTokens),
      cost_usd: Number(add('cost_usd', patch.spend.costUsd).toFixed(4)),
    })
  }
  const { error } = await db.from('ai_runs').update(row).eq('id', id)
  if (error) console.error('[ai-hub] run log update failed', { id, message: error.message })
}

const missingTable = (e: { code?: string }) => e.code === '42P01' || e.code === 'PGRST205'

export async function sharedLogSpend(worker: AiWorkerKey, db: SupabaseClient = admin()): Promise<WorkerSpend> {
  const capUsd = workerCapUsd(aiWorker(worker))
  const { data, error } = await db.from('ai_runs').select('cost_usd').eq('website_id', cmsWebsiteId()).eq('worker_key', worker).gte('created_at', vietnamMonthStart()).limit(5000)
  if (error) {
    if (missingTable(error)) return { spentUsd: 0, capUsd }
    throw new Error(error.message)
  }
  return { spentUsd: ((data ?? []) as { cost_usd: number | string }[]).reduce((n, r) => n + (Number(r.cost_usd) || 0), 0), capUsd }
}

/** Refuses a new call once this AI's own monthly cap is used. */
export async function assertBudget(worker: AiWorkerKey) {
  const { spentUsd, capUsd } = await sharedLogSpend(worker)
  if (spentUsd >= capUsd) throw new AiImportError('config', 'budget_exhausted', `${aiWorker(worker).name} đã dùng hết hạn mức tháng này (${spentUsd.toFixed(2)}/${capUsd} USD).`)
}

const READ_LIMIT = 600
type LogWords = Partial<Record<RunState, string>>

/** Control-room reader for any AI that writes to ai_runs. `staleHours`: nobody decides on older waiting items any more. */
export async function sharedLogReport(client: SupabaseClient, worker: AiWorkerKey, options: { words: LogWords; staleHours?: number; hrefOf?: (runId: string) => string }): Promise<WorkerReport | null> {
  const { data, error } = await client
    .from('ai_runs')
    .select('id, product_area, status, is_auto, title, cost_usd, created_at, finished_at')
    .eq('website_id', cmsWebsiteId())
    .eq('worker_key', worker)
    .order('created_at', { ascending: false })
    .limit(READ_LIMIT)
  if (error) {
    if (missingTable(error)) return null
    throw new Error(error.message)
  }
  const oldest = options.staleHours ? Date.now() - options.staleHours * 3_600_000 : 0
  return {
    autoRun: true,
    readLimit: READ_LIMIT,
    runs: ((data ?? []) as Record<string, unknown>[]).map((r): WorkerRun => {
      const createdAt = String(r.created_at)
      let state = fromRow(r.status)
      // Left half-way, or only a test: no result to count.
      const outcome = state === 'running' || (state === 'closed' && isTrial(String(r.title))) ? 'none' : undefined
      if ((state === 'waiting' || state === 'running') && Date.parse(createdAt) < oldest) state = 'closed'
      const title = String(r.title || aiWorker(worker).name)
      const word = options.words[state]
      return {
        id: String(r.id),
        product: isProductArea(r.product_area) ? r.product_area : null,
        state,
        auto: r.is_auto === true,
        createdAt,
        finishedAt: typeof r.finished_at === 'string' ? r.finished_at : '',
        costUsd: Number(r.cost_usd) || 0,
        title,
        log: word ? `${word}: ${title}` : '',
        href: options.hrefOf?.(String(r.id)) ?? aiWorker(worker).href,
        outcome,
      }
    }),
  }
}
