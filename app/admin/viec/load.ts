import 'server-only'
import { leadClient } from '@/app/admin/leads/load'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { rowToWorkItem, type WorkItem } from '@/lib/work-items/work-items'

const COLUMNS =
  'id, kind, title, quote, customer_name, submission_id, source, source_label, due_at, assigned_to, status, result_note, closed_at, closed_by, created_at, created_by, lead:form_submissions(full_name)'

export const OPEN_LIMIT = 1000
export const CLOSED_LIMIT = 500

/** 42P01 / PGRST205: the table is not there yet (code deployed before migration 0082). */
export const isMissingWorkTable = (error: { code?: string } | null) => error?.code === '42P01' || error?.code === 'PGRST205'

/** Session client: RLS (policies/0056) decides what this person sees. null = migration 0082 not applied. */
export async function listWorkItems(): Promise<{ items: WorkItem[]; truncated: boolean } | null> {
  const client = await leadClient()
  const base = () => client.from('work_items').select(COLUMNS).eq('website_id', cmsWebsiteId())
  const [open, closed] = await Promise.all([
    base().eq('status', 'open').order('due_at', { ascending: true, nullsFirst: false }).limit(OPEN_LIMIT),
    base().neq('status', 'open').order('closed_at', { ascending: false }).limit(CLOSED_LIMIT),
  ])
  const error = open.error ?? closed.error
  if (isMissingWorkTable(error)) return null
  if (error) throw new Error(error.message)
  const rows = [...(open.data ?? []), ...(closed.data ?? [])] as unknown as Record<string, unknown>[]
  return { items: rows.map(rowToWorkItem), truncated: (open.data ?? []).length >= OPEN_LIMIT }
}
