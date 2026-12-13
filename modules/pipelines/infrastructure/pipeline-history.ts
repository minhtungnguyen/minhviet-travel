import 'server-only'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'
import type { HistoryRow } from '@/lib/pipelines/history-labels'

/**
 * Step history of ONE item for its Pipeline card. audit_logs can only be
 * read with `audit.read` (Quản trị, CEO, kế toán trưởng), but a writer must
 * see why their article was returned, so this reads with the service-role
 * client (admin-client exception #6).
 *
 * Callers MUST have checked that the person can read the item itself
 * (e.g. ContentService.getArticle, or the ai_import_jobs RLS read) before
 * calling. Read-only; returns only time, action, reason and the actor's
 * display name of the listed actions of that one entity: no IP, user
 * agent, request id or other people's activity.
 */
export async function readPipelineHistory(
  entityType: 'content_article' | 'ai_import_job',
  entityId: string,
  actions: string[],
  /** Also look up these people's names (e.g. the creator, shown as "Người giữ"). */
  extraUserIds: (string | null | undefined)[] = [],
  limit = 40,
): Promise<{ rows: HistoryRow[]; names: Map<string, string> }> {
  try {
    const admin = getAdminSupabaseClient()
    const { data, error } = await admin
      .from('audit_logs')
      .select('action, created_at, actor_user_id, reason')
      .eq('entity_type', entityType)
      .eq('entity_id', entityId)
      .in('action', actions)
      .order('created_at', { ascending: false })
      .limit(limit)
    if (error) throw error
    const rows: HistoryRow[] = (data ?? []).map((r) => ({
      action: r.action,
      createdAt: r.created_at,
      actorUserId: r.actor_user_id,
      reason: r.reason,
    }))
    const ids = [...new Set([...rows.map((r) => r.actorUserId), ...extraUserIds].filter((id): id is string => Boolean(id)))]
    let names = new Map<string, string>()
    if (ids.length) {
      const { data: profiles, error: profileError } = await admin.from('user_profiles').select('id, display_name').in('id', ids)
      if (profileError) throw profileError
      names = new Map((profiles ?? []).map((p) => [p.id, p.display_name]))
    }
    return { rows, names }
  } catch (error) {
    // The card still works without history (e.g. service-role key missing on a preview).
    console.error('[pipeline] Không đọc được lịch sử chuyển bước.', error)
    return { rows: [], names: new Map() }
  }
}

/**
 * Latest of the given step actions for each of several items (e.g. when
 * each article in "Việc của tôi" was sent for review). Same rule as above:
 * only for items the caller already read through the session client.
 */
export async function readLatestStepActions(
  entityType: 'content_article' | 'ai_import_job',
  entityIds: string[],
  actions: string[],
): Promise<Map<string, HistoryRow>> {
  const out = new Map<string, HistoryRow>()
  if (entityIds.length === 0) return out
  try {
    const admin = getAdminSupabaseClient()
    const { data, error } = await admin
      .from('audit_logs')
      .select('entity_id, action, created_at, actor_user_id, reason')
      .eq('entity_type', entityType)
      .in('entity_id', entityIds.slice(0, 200))
      .in('action', actions)
      .order('created_at', { ascending: false })
      .limit(2000)
    if (error) throw error
    for (const r of data ?? []) {
      if (!r.entity_id || out.has(r.entity_id)) continue
      out.set(r.entity_id, { action: r.action, createdAt: r.created_at, actorUserId: r.actor_user_id, reason: r.reason })
    }
  } catch (error) {
    console.error('[pipeline] Không đọc được bước gần nhất.', error)
  }
  return out
}
