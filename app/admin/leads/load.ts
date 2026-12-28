import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { DEFAULT_PIPELINE_CONFIG, isInteractionKind, pipelineConfigFromRows, rowToAdminLead, type AdminLead, type AssigneeNames, type DealValues, type LeadInteraction, type PipelineConfig } from '@/lib/leads/admin-leads'

/** Session client: RLS (forms.submission.read on form_submissions) is the gate. */
export async function leadClient(): Promise<SupabaseClient> {
  return (await getServerSupabaseClient()) as unknown as SupabaseClient
}

/** Newest first. The list page filters in memory; enough while volume is in the hundreds. */
export const LEAD_LIST_LIMIT = 2000

/** Columns the screen had before the CRM migrations (PR #56). */
const BASE_COLUMNS =
  'id, submitted_at, created_at, submission_type, full_name, phone, email, source_url, page_title, utm_campaign, utm_content, last_channel, status, sales_stage, is_read, payload'
/** CRM tháng 1: migrations 0035 (assign), 0036 (next step), 0037 (manual/dedup), 0038 (consent). */
const CRM_COLUMNS =
  'assigned_to, assigned_at, next_action, next_action_due_at, last_contacted_at, duplicate_of, source_label, created_by, consent_marketing, consent_marketing_at'
/** CRM tháng 2: migration 0041 (pipeline). */
const PIPELINE_COLUMNS = 'stage_changed_at, lost_reason, lost_note'
/** CRM tháng 2: migration 0042 (hồ sơ khách). */
const CUSTOMER_COLUMNS = 'contact_id, account_id'
/** Nhãn sản phẩm: migration 0070 (which product the lead is about). */
const PRODUCT_COLUMNS = 'product_type, product_key'

export async function listAdminLeads(): Promise<{ leads: AdminLead[]; truncated: boolean }> {
  const client = await leadClient()
  const run = (columns: string) =>
    client.from('form_submissions').select(columns).eq('website_id', cmsWebsiteId()).order('submitted_at', { ascending: false }).limit(LEAD_LIST_LIMIT)
  let { data, error } = await run(`${BASE_COLUMNS}, ${CRM_COLUMNS}, ${PIPELINE_COLUMNS}, ${CUSTOMER_COLUMNS}, ${PRODUCT_COLUMNS}`)
  if (error?.code === '42703') ({ data, error } = await run(`${BASE_COLUMNS}, ${CRM_COLUMNS}, ${PIPELINE_COLUMNS}, ${CUSTOMER_COLUMNS}`))
  if (error?.code === '42703') ({ data, error } = await run(`${BASE_COLUMNS}, ${CRM_COLUMNS}, ${PIPELINE_COLUMNS}`))
  // 42703 = a column does not exist yet (code deployed before its
  // migration): step back to the columns of the previous release.
  if (error?.code === '42703') ({ data, error } = await run(`${BASE_COLUMNS}, ${CRM_COLUMNS}`))
  if (error?.code === '42703') ({ data, error } = await run(BASE_COLUMNS))
  if (error) throw new Error(error.message)
  const rows = (data ?? []) as unknown as Record<string, unknown>[]
  return { leads: rows.map(rowToAdminLead), truncated: rows.length >= LEAD_LIST_LIMIT }
}

/** true once migration 0070 is applied (form_submissions.product_type exists). */
export async function leadProductColumnsReady(): Promise<boolean> {
  const client = await leadClient()
  const { error } = await client.from('form_submissions').select('product_type').limit(1)
  return !error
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

/**
 * Timeline entries for the given leads, newest first, grouped by lead.
 * RLS (policies/0023) only returns entries of leads this person may see.
 * Before migration 0036 the table does not exist: return no entries.
 */
export async function listLeadInteractions(leadIds: string[]): Promise<Record<string, LeadInteraction[]>> {
  const out: Record<string, LeadInteraction[]> = {}
  if (leadIds.length === 0) return out
  const client = await leadClient()
  for (let i = 0; i < leadIds.length; i += 200) {
    const { data, error } = await client
      .from('lead_interactions')
      .select('id, submission_id, kind, body, created_by, created_at')
      .in('submission_id', leadIds.slice(i, i + 200))
      .order('created_at', { ascending: false })
      .limit(5000)
    if (error || !Array.isArray(data)) return out
    for (const r of data as Record<string, unknown>[]) {
      if (!isInteractionKind(r.kind)) continue
      const item: LeadInteraction = {
        id: String(r.id),
        submissionId: String(r.submission_id),
        kind: r.kind,
        body: String(r.body ?? ''),
        createdBy: String(r.created_by ?? ''),
        createdAt: String(r.created_at ?? ''),
      }
      ;(out[item.submissionId] ??= []).push(item)
    }
  }
  return out
}

export type DuplicateHit = { id: string; submittedAt: string; stage: string; assigneeName: string; canOpen: boolean; match: 'phone' | 'email' }

/** policies/0024 find_lead_duplicates: no customer data, only who handles it. Empty before 0024 is applied. */
export async function findLeadDuplicates(phone: string, email: string, exclude?: string): Promise<DuplicateHit[]> {
  const client = await leadClient()
  const { data, error } = await client.rpc('find_lead_duplicates', { p_phone: phone || null, p_email: email || null, p_exclude: exclude ?? null })
  if (error || !Array.isArray(data)) return []
  return (data as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    submittedAt: String(r.submitted_at ?? ''),
    stage: String(r.sales_stage ?? ''),
    assigneeName: String(r.assignee_name ?? ''),
    canOpen: Boolean(r.can_open),
    match: r.match === 'email' ? 'email' : 'phone',
  }))
}

/**
 * Stage names and "Khách không mua" reasons as set in Admin → Cài đặt
 * (policies/0026 lead_pipeline_config). Defaults before 0026 is applied.
 */
export async function loadPipelineConfig(): Promise<PipelineConfig> {
  const client = await leadClient()
  const { data, error } = await client.rpc('lead_pipeline_config')
  if (error || !Array.isArray(data)) return DEFAULT_PIPELINE_CONFIG
  return pipelineConfigFromRows(data as { key: string; value: unknown }[])
}

/**
 * Estimated deal values. RLS (policies/0026) returns rows only to holders of
 * sales.deal_value.manage, and only for leads they can see; the page also
 * skips the call for everyone else. Empty before migration 0041.
 */
export async function listDealValues(leadIds: string[]): Promise<DealValues> {
  const out: DealValues = {}
  if (leadIds.length === 0) return out
  const client = await leadClient()
  for (let i = 0; i < leadIds.length; i += 200) {
    const { data, error } = await client.from('lead_deal_values').select('submission_id, estimated_value').in('submission_id', leadIds.slice(i, i + 200))
    if (error || !Array.isArray(data)) return out
    for (const r of data as { submission_id: string; estimated_value: number | string | null }[]) {
      if (r.estimated_value != null) out[r.submission_id] = Number(r.estimated_value)
    }
  }
  return out
}
