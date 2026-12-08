import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'
import { getTelegramConfig, sendTelegramMessage } from '@/lib/telegram'
import { ResendEmailProvider } from '@/integrations/email/providers/resend-provider'
import { DEFAULT_LEADS_EMAIL_FROM } from '@/lib/leads/lead-channels'
import { buildAssignedTelegram } from '@/lib/leads/lead-reminders'

/**
 * "Bạn được giao khách mới": Telegram group line + an email to the assignee.
 * Best effort: a failed notice never undoes the assignment, and nothing here
 * logs customer data.
 */
export async function notifyLeadAssigned(leadId: string, assigneeId: string, actorId: string): Promise<void> {
  try {
    const admin = getAdminSupabaseClient() as unknown as SupabaseClient
    const [{ data: lead }, { data: people }] = await Promise.all([
      admin.from('form_submissions').select('full_name, payload').eq('id', leadId).maybeSingle(),
      admin.from('user_profiles').select('id, display_name').in('id', [assigneeId, actorId]),
    ])
    if (!lead) return
    const name = (id: string) => ((people ?? []) as { id: string; display_name: string }[]).find((p) => p.id === id)?.display_name ?? ''
    const payload = ((lead as { payload?: unknown }).payload ?? {}) as Record<string, unknown>
    const service = String(payload.serviceInterestLabel ?? payload.serviceInterest ?? '')
    const customer = String((lead as { full_name?: string }).full_name ?? '')
    const url = `${(process.env.APP_URL || 'https://minhviettravel.com').replace(/\/$/, '')}/admin/leads?phu_trach=me`

    const telegram = getTelegramConfig()
    if (telegram) await sendTelegramMessage(telegram, buildAssignedTelegram(customer, service, name(assigneeId), assigneeId === actorId ? '' : name(actorId), url)).catch(() => undefined)

    const resendKey = process.env.RESEND_API_KEY?.trim()
    if (resendKey && assigneeId !== actorId) {
      const { data: user } = await admin.auth.admin.getUserById(assigneeId)
      const to = user?.user?.email
      if (to) {
        const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        await new ResendEmailProvider(resendKey, process.env.LEADS_EMAIL_FROM || DEFAULT_LEADS_EMAIL_FROM)
          .send({
            to,
            subject: `[Giao khách] ${customer}${service ? ` · ${service}` : ''}`.replace(/[\r\n]+/g, ' ').slice(0, 200),
            html: `<p>Bạn vừa được giao khách <strong>${esc(customer)}</strong>${service ? ` (${esc(service)})` : ''}.</p><p><a href="${esc(url)}">Mở khách của tôi</a></p>`,
          })
          .catch(() => undefined)
      }
    }
  } catch {
    console.error('[notifyLeadAssigned] failed')
  }
}
