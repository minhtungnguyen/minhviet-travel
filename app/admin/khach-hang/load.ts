import 'server-only'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { leadClient } from '@/app/admin/leads/load'
import { rowToAccount, rowToContact, type CrmAccount, type CrmContact, type CustomerLead } from '@/lib/crm/customers'

/** Enough for the first year; the page says so when it is reached. */
export const CUSTOMER_LIST_LIMIT = 2000

/**
 * Companies, people and the requests linked to them, as RLS (policies/0027)
 * lets this person see them. Before migration 0042 the tables do not exist:
 * `ready` is false and the page explains that instead of failing.
 */
export async function loadCustomers(): Promise<{ ready: boolean; accounts: CrmAccount[]; contacts: CrmContact[]; leads: CustomerLead[]; truncated: boolean }> {
  const client = await leadClient()
  const site = cmsWebsiteId()
  const [acc, con, sub] = await Promise.all([
    client.from('crm_accounts').select('id, name, tax_code, address, note, created_at').eq('website_id', site).is('merged_into_id', null).order('created_at', { ascending: false }).limit(CUSTOMER_LIST_LIMIT),
    client
      .from('crm_contacts')
      .select('id, account_id, full_name, phone, email, job_title, is_primary, note, created_at')
      .eq('website_id', site)
      .is('merged_into_id', null)
      .order('created_at', { ascending: false })
      .limit(CUSTOMER_LIST_LIMIT),
    client
      .from('form_submissions')
      .select('id, contact_id, account_id, submitted_at, created_at, sales_stage, status, payload')
      .eq('website_id', site)
      .is('duplicate_of', null)
      .or('contact_id.not.is.null,account_id.not.is.null')
      .order('submitted_at', { ascending: false })
      .limit(CUSTOMER_LIST_LIMIT),
  ])
  if (acc.error || con.error || sub.error) {
    const missing = [acc.error, con.error, sub.error].some((e) => e && (e.code === '42P01' || e.code === '42703' || e.code === 'PGRST205'))
    if (missing) return { ready: false, accounts: [], contacts: [], leads: [], truncated: false }
    throw new Error((acc.error ?? con.error ?? sub.error)?.message)
  }
  const leads: CustomerLead[] = ((sub.data ?? []) as Record<string, unknown>[]).map((r) => {
    const payload = (r.payload && typeof r.payload === 'object' ? r.payload : {}) as Record<string, unknown>
    return {
      id: String(r.id),
      contactId: String(r.contact_id ?? ''),
      accountId: String(r.account_id ?? ''),
      submittedAt: String(r.submitted_at ?? r.created_at ?? ''),
      service: String(payload.serviceInterestLabel ?? payload.serviceInterest ?? ''),
      stage: String(r.sales_stage ?? 'new'),
      isSpam: r.status === 'SPAM',
    }
  })
  const accounts = ((acc.data ?? []) as Record<string, unknown>[]).map(rowToAccount)
  const contacts = ((con.data ?? []) as Record<string, unknown>[]).map(rowToContact)
  return { ready: true, accounts, contacts, leads, truncated: [accounts, contacts, leads].some((l) => l.length >= CUSTOMER_LIST_LIMIT) }
}

/** Companies for the "Gắn công ty" picker on a request (id + name only). */
export async function listAccountOptions(): Promise<{ id: string; name: string; taxCode: string }[]> {
  const client = await leadClient()
  const { data, error } = await client.from('crm_accounts').select('id, name, tax_code').eq('website_id', cmsWebsiteId()).is('merged_into_id', null).order('name').limit(CUSTOMER_LIST_LIMIT)
  if (error || !Array.isArray(data)) return []
  return (data as Record<string, unknown>[]).map((r) => ({ id: String(r.id), name: String(r.name), taxCode: String(r.tax_code ?? '') }))
}
