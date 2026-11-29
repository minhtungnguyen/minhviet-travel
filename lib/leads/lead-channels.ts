import 'server-only'
import { createHash } from 'node:crypto'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'
import { getLeadDatabaseEnv } from '@/shared/env'
import { resolveWebsiteOrganizationId } from '@/shared/organization/resolve-website-organization'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { FormsService } from '@/modules/forms/application/forms.service'
import { SupabaseFormsRepository } from '@/modules/forms/infrastructure/forms.repository'
import { webhookChannel, type DeliveryChannel } from '@/lib/leads/deliver'
import type { LeadFormInput } from '@/lib/cms/schema'

/** The form catalog row seeded in database/seeds/0005_cms_navigation_forms_seo.sql. */
const LEAD_FORM_KEY = 'contact'

export type LeadPayload = LeadFormInput & {
  source: string
  submittedAt: string
  [extra: string]: unknown
}

/**
 * Same person + same contact details + same need within a 10-minute
 * window = the same lead (double click, retry after a slow response).
 * The unique index on form_submissions.idempotency_key turns that into a
 * no-op instead of a duplicate row in the sales inbox.
 */
export function leadIdempotencyKey(lead: LeadPayload, now = Date.now()): string {
  const bucket = Math.floor(now / (10 * 60 * 1000))
  const raw = [lead.intent, lead.phone.trim(), lead.email.trim().toLowerCase(), lead.serviceInterest, lead.source, bucket].join('|')
  return `lead:${createHash('sha256').update(raw).digest('hex')}`
}

function databaseChannel(websiteId: string): DeliveryChannel<LeadPayload> {
  return {
    name: 'database',
    async deliver(lead) {
      const admin = getAdminSupabaseClient()
      const repository = new SupabaseFormsRepository(admin)
      const form = await repository.findFormByKey(websiteId, LEAD_FORM_KEY)
      if (!form || form.status !== 'ACTIVE') throw new Error(`Form "${LEAD_FORM_KEY}" is missing or inactive for website ${websiteId}`)
      const organizationId = await resolveWebsiteOrganizationId(admin, websiteId)

      const { intent, fullName, email, phone, source, ...rest } = lead
      const service = new FormsService(repository, admin, recordAuditLog)
      await service.submitPublic(
        organizationId,
        websiteId,
        form.id,
        {
          submissionType: intent,
          fullName,
          phone,
          email,
          sourceUrl: source,
          // The current lead forms have no consent checkbox — recorded
          // as false rather than assumed.
          consentMarketing: false,
          consentPrivacy: false,
          idempotencyKey: leadIdempotencyKey(lead),
          payload: rest,
        },
        `lead-${crypto.randomUUID()}`,
      )
    },
  }
}

/**
 * Every lead channel that is configured in this environment. The DB is
 * the system of record (visible to staff via /api/v1/form-submissions);
 * the webhook is an optional push to a CRM/inbox.
 */
export function getLeadChannels(): DeliveryChannel<LeadPayload>[] {
  const channels: DeliveryChannel<LeadPayload>[] = []
  const db = getLeadDatabaseEnv()
  if (db) channels.push(databaseChannel(db.websiteId))
  const webhookUrl = process.env.LEADS_WEBHOOK_URL
  if (webhookUrl) channels.push(webhookChannel<LeadPayload>('webhook', webhookUrl))
  return channels
}
