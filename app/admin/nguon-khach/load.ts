import 'server-only'
import { leadClient } from '@/app/admin/leads/load'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { rowToReportLead, type ReportClick, type ReportLead } from '@/lib/leads/source-report'

/** No name, email, phone or message: only what the report counts. */
const BASE = 'submitted_at, created_at, status, sales_stage, first_channel, last_channel, utm_source, utm_medium, utm_campaign, source_url, page_title, last_touch, form_source:payload->>formSource'
/** Columns from the CRM migrations (0037: manual leads + merge). */
const CRM = 'source_label, duplicate_of'

const CLICK_BASE = 'created_at, channel, page_path, last_channel'

/** Enough for the longest range (previous month / 90 days) at today's volume. */
const LIMIT = 5000

/**
 * Session client, so RLS decides what is counted: a manager sees every
 * lead, a salesperson only the leads assigned to them (policies/0022).
 */
export async function loadSourceReportRows(since: Date): Promise<{ leads: ReportLead[]; clicks: ReportClick[]; truncated: boolean }> {
  const client = await leadClient()
  const website = cmsWebsiteId()
  const run = (columns: string) =>
    client.from('form_submissions').select(columns).eq('website_id', website).gte('submitted_at', since.toISOString()).order('submitted_at', { ascending: false }).limit(LIMIT)
  let { data, error } = await run(`${BASE}, ${CRM}`)
  if (error?.code === '42703') ({ data, error } = await run(BASE))
  if (error) throw new Error(error.message)
  const leadRows = (data ?? []) as unknown as Record<string, unknown>[]

  const runClicks = (columns: string) =>
    client.from('contact_click_events').select(columns).eq('website_id', website).gte('created_at', since.toISOString()).order('created_at', { ascending: false }).limit(LIMIT * 4)
  let clickRes = await runClicks(`${CLICK_BASE}, utm_source, utm_medium, utm_campaign`)
  // Campaign on presses: migration 0075.
  if (clickRes.error?.code === '42703') clickRes = await runClicks(CLICK_BASE)
  const clickRows = (clickRes.error ? [] : (clickRes.data ?? [])) as unknown as Record<string, unknown>[]

  return {
    leads: leadRows.map(rowToReportLead),
    clicks: clickRows.map((r) => ({
      createdAt: String(r.created_at ?? ''),
      channel: String(r.channel ?? ''),
      pagePath: String(r.page_path ?? ''),
      lastChannel: String(r.last_channel ?? ''),
      utmSource: String(r.utm_source ?? ''),
      utmMedium: String(r.utm_medium ?? ''),
      utmCampaign: String(r.utm_campaign ?? ''),
    })),
    truncated: leadRows.length >= LIMIT,
  }
}
