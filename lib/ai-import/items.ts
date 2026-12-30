import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'
import {
  AI_EVENT_COLUMNS,
  AI_ITEM_COLUMNS,
  AI_ITEM_COLUMNS_HOTELS,
  AI_ITEM_COLUMNS_PROGRAMS,
  AI_ITEM_COLUMNS_R2,
  isMissingR2Table,
  rowToEvent,
  rowToItem,
  type AiEventOutcome,
  type AiEventStep,
  type AiImportEvent,
  type AiImportItem,
} from '@/lib/ai-import/item-model'

/**
 * Reads / writes for AI Import R2 (migration 0051). Decisions and the log go
 * through the SESSION client, so RLS (policies/0033) and the trigger
 * ai_import_items_guard stay the real gate (self-approve block, top-role
 * publish). Only the background worker writes its own log lines with the
 * service role (AI read cost: no user session exists then).
 * Every function copes with the tables not existing yet (`ready: false`).
 */

export async function listItems(client: SupabaseClient, jobId: string): Promise<{ ready: boolean; items: AiImportItem[] }> {
  const read = (columns: string) => client.from('ai_import_items').select(columns).eq('job_id', jobId).order('item_index')
  let { data, error } = await read(AI_ITEM_COLUMNS)
  // 42703: migration 0081 (school programmes), 0079 (programmes) or 0055 (hotels) not applied yet; the rest keeps working.
  for (const columns of [AI_ITEM_COLUMNS_PROGRAMS, AI_ITEM_COLUMNS_HOTELS, AI_ITEM_COLUMNS_R2]) if (error?.code === '42703') ({ data, error } = await read(columns))
  if (error) {
    if (isMissingR2Table(error)) return { ready: false, items: [] }
    throw new Error(error.message)
  }
  return { ready: true, items: ((data ?? []) as unknown as Record<string, unknown>[]).map(rowToItem).filter((i): i is AiImportItem => i !== null) }
}

export async function listEvents(client: SupabaseClient, jobId: string): Promise<AiImportEvent[]> {
  const { data, error } = await client.from('ai_import_events').select(AI_EVENT_COLUMNS).eq('job_id', jobId).order('created_at').limit(300)
  if (error) return []
  return ((data ?? []) as Record<string, unknown>[]).map(rowToEvent).filter((e): e is AiImportEvent => e !== null)
}

export type EventInput = { jobId: string; step: AiEventStep; outcome?: AiEventOutcome; itemIndex?: number | null; detail?: Record<string, unknown>; costUsd?: number }

function eventRow(e: EventInput) {
  return { job_id: e.jobId, step: e.step, outcome: e.outcome ?? 'ok', item_index: e.itemIndex ?? null, detail: e.detail ?? {}, ...(e.costUsd !== undefined ? { cost_usd: e.costUsd } : {}) }
}

/** Best effort: a missing table or a failed log line never changes the outcome of the action. */
export async function logEvent(client: SupabaseClient, event: EventInput) {
  try {
    const { error } = await client.from('ai_import_events').insert(eventRow(event))
    if (error && !isMissingR2Table(error)) console.error('[ai-import] event log failed', { step: event.step, code: error.code })
  } catch {
    // ignore
  }
}

/** Worker side (no session): AI read / checks lines with their cost. */
export async function logWorkerEvent(event: EventInput) {
  await logEvent(getAdminSupabaseClient() as unknown as SupabaseClient, event)
}
