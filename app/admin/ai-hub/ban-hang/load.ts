import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { rowToAdminLead, zaloPhone } from '@/lib/leads/admin-leads'
import { leadQuestion, leadReplyChannel } from '@/lib/sales-assistant/lead-text'
import { CHANNELS, needSchema, type Channel, type Need, type Suggestion } from '@/lib/sales-assistant/model'

/** Session client: RLS (policies/0042) decides whose requests a person sees. */
export const salesClient = async () => (await getServerSupabaseClient()) as unknown as SupabaseClient

export type SalesRequest = {
  id: string
  leadId: string | null
  runId: string | null
  channel: Channel
  customerText: string
  need: Need | null
  suggestion: Suggestion | null
  receivedAt: string
  createdAt: string
  finalMessage: string
  sentAt: string | null
  rating: 'good' | 'edited' | 'bad' | null
  /** Only the person who made it can send or rate it. */
  mine: boolean
}

const COLUMNS = 'id, lead_id, run_id, channel, customer_text, need, suggestion, received_at, created_at, final_message, sent_at, rating, created_by'
const missing = (e: { code?: string }) => e.code === '42P01' || e.code === 'PGRST205'

function toRequest(r: Record<string, unknown>, me: string): SalesRequest {
  return {
    id: String(r.id),
    leadId: (r.lead_id as string | null) ?? null,
    runId: (r.run_id as string | null) ?? null,
    channel: CHANNELS.find((c) => c === r.channel) ?? 'other',
    customerText: String(r.customer_text ?? ''),
    need: r.need ? needSchema.parse(r.need) : null,
    suggestion: (r.suggestion as Suggestion | null) ?? null,
    receivedAt: String(r.received_at),
    createdAt: String(r.created_at),
    finalMessage: String(r.final_message ?? ''),
    sentAt: (r.sent_at as string | null) ?? null,
    rating: (r.rating as SalesRequest['rating']) ?? null,
    mine: r.created_by === me,
  }
}

/** `ready: false` = migration 0059 is not applied yet: the page says so instead of failing. */
export async function loadSalesRequests(me: string, limit = 40): Promise<{ ready: boolean; requests: SalesRequest[] }> {
  const db = await salesClient()
  const { data, error } = await db.from('sales_assist_requests').select(COLUMNS).eq('website_id', cmsWebsiteId()).order('created_at', { ascending: false }).limit(limit)
  if (error) {
    if (missing(error)) return { ready: false, requests: [] }
    throw new Error(error.message)
  }
  return { ready: true, requests: ((data ?? []) as Record<string, unknown>[]).map((r) => toRequest(r, me)) }
}

export async function loadSalesRequest(id: string, me: string): Promise<SalesRequest | null> {
  const db = await salesClient()
  const { data, error } = await db.from('sales_assist_requests').select(COLUMNS).eq('id', id).eq('website_id', cmsWebsiteId()).maybeSingle()
  if (error || !data) return null
  return toRequest(data as Record<string, unknown>, me)
}

export type LeadForReply = { id: string; name: string; question: string; receivedAt: string; email: string; zalo: string | null; channel: Channel }

/** The lead this person may see, with what the customer asked. The name and contacts stay on staff's screen. */
export async function loadLeadForReply(id: string): Promise<LeadForReply | null> {
  const db = await salesClient()
  const { data, error } = await db.from('form_submissions').select('*').eq('id', id).eq('website_id', cmsWebsiteId()).maybeSingle()
  if (error || !data) return null
  const lead = rowToAdminLead(data as Record<string, unknown>)
  return { id: lead.id, name: lead.fullName, question: leadQuestion(lead), receivedAt: lead.submittedAt, email: lead.email, zalo: zaloPhone(lead.phone), channel: leadReplyChannel(data as Record<string, unknown>) }
}
