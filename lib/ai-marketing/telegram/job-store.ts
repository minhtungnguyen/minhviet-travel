import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'
import { resolveWebsiteOrganizationId } from '@/shared/organization/resolve-website-organization'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { ContentService } from '@/modules/content/application/content.service'
import { SupabaseContentRepository } from '@/modules/content/infrastructure/content.repository'
import type { DraftCheck } from '@/lib/ai-marketing/draft'

/** What the Telegram buttons and the Telegram photos both need. */

export const admin = () => getAdminSupabaseClient() as unknown as SupabaseClient

export function contentService() {
  const client = getAdminSupabaseClient()
  return new ContentService(new SupabaseContentRepository(client), (websiteId) => resolveWebsiteOrganizationId(client, websiteId), (input) => recordAuditLog({ ...input, source: 'system' }))
}

export type JobRow = { id: string; website_id: string; status: string; article_id: string | null; checks: DraftCheck[] | null; result: Record<string, unknown> | null; finished_at: string | null; topic: { title: string } | { title: string }[] | null }

export async function loadJob(jobId: string): Promise<JobRow | null> {
  const { data } = await admin().from('ai_marketing_jobs').select('id, website_id, status, article_id, checks, result, finished_at, topic:ai_marketing_topics(title)').eq('id', jobId).maybeSingle()
  return data as JobRow | null
}
