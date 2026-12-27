import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { AiImportError } from '@/lib/ai-import/ai-error'
import type { AiWorkerKey } from '@/lib/ai-hub/registry'
import { stoppedReason, type AiSwitchBoard } from '@/lib/ai-hub/switch-rules'

/**
 * Read with the service role: the 06:00 run has no signed-in person, and the
 * answer is only on/off. A missing table (code deployed before the SQL) means
 * "on"; any other database error is thrown, so an AI never runs on a guess.
 */
export async function loadAiSwitches(websiteId = cmsWebsiteId()): Promise<AiSwitchBoard> {
  const db = getAdminSupabaseClient() as unknown as SupabaseClient
  const { data, error } = await db.from('ai_switches').select('worker_key, is_on, reason, updated_at').eq('website_id', websiteId)
  if (error) {
    if (error.code === '42P01' || error.code === 'PGRST205') return { ready: false, switches: [] }
    throw new Error(error.message)
  }
  const rows = (data ?? []) as { worker_key: string; is_on: boolean; reason: string | null; updated_at: string }[]
  return { ready: true, switches: rows.map((r) => ({ key: r.worker_key, on: r.is_on, reason: r.reason ?? '', updatedAt: r.updated_at })) }
}

export const aiStoppedReason = async (key: AiWorkerKey) => stoppedReason(await loadAiSwitches(), key)

/** The gate in front of every Claude call. New AIs get it from askClaudeJson (lib/ai-hub/ask-claude.ts). */
export async function assertAiOn(key: AiWorkerKey): Promise<void> {
  const reason = await aiStoppedReason(key)
  if (reason) throw new AiImportError('config', 'switched_off', reason)
}
