import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { rowToAdminLead, type AdminLead, type AssigneeNames } from '@/lib/leads/admin-leads'

/** Session client: RLS (forms.submission.read on form_submissions) is the gate. */
export async function leadClient(): Promise<SupabaseClient> {
  return (await getServerSupabaseClient()) as unknown as SupabaseClient
}

/** Newest first. The list page filters in memory; enough while volume is in the hundreds. */
export const LEAD_LIST_LIMIT = 2000

const COLUMNS =
  'id, submitted_at, created_at, submission_type, full_name, phone, email, source_url, page_title, utm_campaign, last_channel, status, sales_stage, is_read, payload, assigned_to, assigned_at'

export async function listAdminLeads(): Promise<{ leads: AdminLead[]; truncated: boolean }> {
  const client = await leadClient()
  const { data, error } = await client
    .from('form_submissions')
    .select(COLUMNS)
    .eq('website_id', cmsWebsiteId())
    .order('submitted_at', { ascending: false })
    .limit(LEAD_LIST_LIMIT)
  if (error) throw new Error(error.message)
  const rows = (data ?? []) as unknown as Record<string, unknown>[]
  return { leads: rows.map(rowToAdminLead), truncated: rows.length >= LEAD_LIST_LIMIT }
}

export type LeadAssignee = { id: string; name: string }

/**
 * Staff who can work leads (policies/0022 list_lead_assignees: names only).
 * Before 0022 is applied the function does not exist: return an empty list so
 * the page keeps working and simply hides the assign controls.
 */
export async function listLeadAssignees(): Promise<{ assignees: LeadAssignee[]; names: AssigneeNames }> {
  const client = await leadClient()
  const { data, error } = await client.rpc('list_lead_assignees')
  if (error || !Array.isArray(data)) return { assignees: [], names: {} }
  const assignees = (data as { id: string; display_name: string }[]).map((r) => ({ id: r.id, name: r.display_name }))
  return { assignees, names: Object.fromEntries(assignees.map((a) => [a.id, a.name])) }
}
