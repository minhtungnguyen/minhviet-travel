import 'server-only'
import { createHash } from 'node:crypto'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'
import { getLeadDatabaseEnv } from '@/shared/env'
import { resolveWebsiteOrganizationId } from '@/shared/organization/resolve-website-organization'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { FormsService } from '@/modules/forms/application/forms.service'
import { SupabaseFormsRepository } from '@/modules/forms/infrastructure/forms.repository'
import { webhookChannel, type DeliveryChannel } from '@/lib/leads/deliver'
import { buildLeadEmail } from '@/lib/leads/lead-email'
import { ResendEmailProvider } from '@/integrations/email/providers/resend-provider'
import type { LeadFormInput } from '@/lib/cms/schema'
import type { Attribution } from '@/lib/attribution/attribution'
import { askSeatsForLead } from '@/lib/seat-requests/notify'
import { buildLeadTelegramMessage, getTelegramConfig, sendTelegramMessage, type TelegramConfig } from '@/lib/telegram'

/** The form catalog row seeded in database/seeds/0005_cms_navigation_forms_seo.sql. */
const LEAD_FORM_KEY = 'contact'

export type LeadPayload = LeadFormInput & {
  source: string
  submittedAt: string
  /** Full URL of the page the form was sent from. */
  pageUrl?: string
  /** Main heading of that page, e.g. the tour name. */
  pageTitle?: string
  /** First/last touch from the visitor's browser (30-day window). */
  attribution?: Attribution
  sessionId?: string
  /** Visitor ticked "Đồng ý nhận tin" (unticked by default). */
  consentMarketing?: boolean
  /** The exact consent sentence shown next to the box (Admin → Cài đặt). */
  consentText?: string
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

/** Server-only facts stored with the lead in the database (never in email/Telegram). */
export type LeadServerContext = {
  /** Spam checks caught it (lib/leads/spam-guard.ts): store as SPAM, skip every notification. */
  spamReasons?: string[]
  /** Salted hash of the visitor's IP, to see floods from one source. */
  ipHash?: string | null
}

function databaseChannel(websiteId: string, context: LeadServerContext = {}): DeliveryChannel<LeadPayload> {
  const spam = (context.spamReasons?.length ?? 0) > 0
  return {
    name: 'database',
    async deliver(lead) {
      const admin = getAdminSupabaseClient()
      const repository = new SupabaseFormsRepository(admin)
      const form = await repository.findFormByKey(websiteId, LEAD_FORM_KEY)
      if (!form || form.status !== 'ACTIVE') throw new Error(`Form "${LEAD_FORM_KEY}" is missing or inactive for website ${websiteId}`)
      const organizationId = await resolveWebsiteOrganizationId(admin, websiteId)

      const { intent, fullName, email, phone, source, pageUrl, pageTitle, attribution, sessionId, consentMarketing, consentText, ...rest } = lead
      const consented = consentMarketing === true
      const last = attribution?.last
      const service = new FormsService(repository, admin, recordAuditLog)
      const saved = await service.submitPublic(
        organizationId,
        websiteId,
        form.id,
        {
          submissionType: intent,
          fullName,
          phone,
          email,
          // The real page URL when the browser sent it; the form's origin tag otherwise.
          sourceUrl: pageUrl ?? source,
          referrer: last?.referrer,
          utmSource: last?.source,
          utmMedium: last?.medium,
          utmCampaign: last?.campaign,
          utmContent: last?.content,
          utmTerm: last?.term,
          anonymousSessionId: sessionId,
          firstChannel: attribution?.first.channel,
          lastChannel: last?.channel,
          firstTouch: attribution?.first,
          lastTouch: last,
          pageTitle,
          // Marketing consent only when the visitor ticked the (unticked by
          // default) box; proof = time, form + page, and the sentence shown.
          consentMarketing: consented,
          consentPrivacy: false,
          consentMarketingAt: consented ? lead.submittedAt : null,
          consentSource: consented ? `${source} · ${pageUrl ?? ''}`.slice(0, 500) : null,
          consentText: consented ? (consentText ?? '').slice(0, 500) || null : null,
          idempotencyKey: leadIdempotencyKey(lead),
          // Also kept in payload so nothing is lost before migration 0027 is applied.
          payload: {
            ...rest,
            formSource: source,
            pageTitle,
            attribution,
            ...(context.ipHash ? { ipHash: context.ipHash } : {}),
            ...(spam ? { spamCheck: { auto: true, reasons: context.spamReasons, at: lead.submittedAt } } : {}),
          },
        },
        `lead-${crypto.randomUUID()}`,
        { markSpam: spam },
      )
      // The supplier of this tour shows no seats: staff get a task to ask them.
      if (!spam) await askSeatsForLead(websiteId, lead, saved.submissionId)
    },
  }
}

/** Default sender works without a verified domain, but Resend then only delivers to the Resend account's own email. */
export const DEFAULT_LEADS_EMAIL_FROM = 'Minh Việt Travel <onboarding@resend.dev>'

function emailChannel(apiKey: string, to: string, from: string): DeliveryChannel<LeadPayload> {
  const provider = new ResendEmailProvider(apiKey, from)
  return {
    name: 'email',
    async deliver(lead) {
      const { subject, html, replyTo } = buildLeadEmail(lead)
      await provider.send({ to, subject, html, replyTo })
    },
  }
}

function telegramChannel(config: TelegramConfig): DeliveryChannel<LeadPayload> {
  return {
    name: 'telegram',
    async deliver(lead) {
      await sendTelegramMessage(config, buildLeadTelegramMessage(lead))
    },
  }
}

/**
 * Every lead channel that is configured in this environment. The DB is
 * the system of record (visible to staff via /api/v1/form-submissions);
 * email (Resend) notifies the sales inbox, e.g. minhvietbooking@gmail.com;
 * the webhook is an optional push to a CRM.
 */
export function getLeadChannels(context: LeadServerContext = {}): DeliveryChannel<LeadPayload>[] {
  const channels: DeliveryChannel<LeadPayload>[] = []
  const db = getLeadDatabaseEnv()
  if (db) channels.push(databaseChannel(db.websiteId, context))
  // Spam is only filed (Admin → tab Spam) — nobody gets pinged for it.
  if ((context.spamReasons?.length ?? 0) > 0) return channels
  const resendKey = process.env.RESEND_API_KEY
  const notifyTo = process.env.LEADS_NOTIFY_EMAIL
  if (resendKey && notifyTo) {
    channels.push(emailChannel(resendKey, notifyTo, process.env.LEADS_EMAIL_FROM || DEFAULT_LEADS_EMAIL_FROM))
  }
  // Telegram rings the sales group within seconds. It runs in parallel
  // with the others and has a 5 s timeout, so a Telegram outage never
  // delays or loses the lead (the DB and email still get it).
  const telegram = getTelegramConfig()
  if (telegram) channels.push(telegramChannel(telegram))
  const webhookUrl = process.env.LEADS_WEBHOOK_URL
  if (webhookUrl) channels.push(webhookChannel<LeadPayload>('webhook', webhookUrl))
  return channels
}

/**
 * Requests with this email in the last `windowMs` (spam included), for the
 * spam check. null when the database is not configured or the count fails:
 * the check is then skipped rather than blocking a real customer.
 */
export async function countRecentLeadsByEmail(email: string, windowMs: number): Promise<number | null> {
  const db = getLeadDatabaseEnv()
  const normalized = email.trim().toLowerCase()
  if (!db || !normalized) return null
  try {
    const { count, error } = await getAdminSupabaseClient()
      .from('form_submissions')
      .select('id', { count: 'exact', head: true })
      .eq('website_id', db.websiteId)
      .ilike('email', normalized.replace(/[\\%_]/g, (c) => `\\${c}`))
      .gte('submitted_at', new Date(Date.now() - windowMs).toISOString())
    if (error) throw new Error(error.message)
    return count ?? 0
  } catch (error) {
    console.error('[spam-guard] could not count recent requests by email', error instanceof Error ? error.message : error)
    return null
  }
}
