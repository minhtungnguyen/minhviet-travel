import 'server-only'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { resolveWebsiteOrganizationId } from '@/shared/organization/resolve-website-organization'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { ContentService } from '@/modules/content/application/content.service'
import { SupabaseContentRepository } from '@/modules/content/infrastructure/content.repository'
import { ServiceTopicRepository } from '@/modules/content/infrastructure/service-topic.repository'

/** Session-bound (RLS as the signed-in user) admin service for /api/v1/content/**. */
export async function getContentService() {
  const client = await getServerSupabaseClient()
  return new ContentService(
    new SupabaseContentRepository(client),
    (websiteId) => resolveWebsiteOrganizationId(client, websiteId),
    recordAuditLog,
    new ServiceTopicRepository(client),
  )
}
