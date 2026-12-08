import { NextResponse, type NextRequest } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { timingSafeEqual } from 'node:crypto'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'
import { getLeadDatabaseEnv } from '@/shared/env'
import { getTelegramConfig, sendTelegramMessage } from '@/lib/telegram'
import { ResendEmailProvider } from '@/integrations/email/providers/resend-provider'
import { DEFAULT_LEADS_EMAIL_FROM } from '@/lib/leads/lead-channels'
import {
  bucketReminders,
  buildDigestTelegram,
  buildPersonalDigestEmail,
  buildSoonTelegram,
  groupByAssignee,
  SOON_WINDOW_MS,
  type ReminderLead,
} from '@/lib/leads/lead-reminders'

export const dynamic = 'force-dynamic'

/**
 * Nhắc việc chăm sóc khách (CRM tháng 1, PR 5).
 *
 *   GET /api/cron/nhac-viec-khach            morning digest (vercel.json, 07:30 giờ VN):
 *                                            Telegram group + one email per staff member
 *   GET /api/cron/nhac-viec-khach?kieu=sap-han  "sắp đến hạn trong 2 giờ" alerts, once per
 *                                            deadline (needs a trigger every 15–30 min)
 *
 * Auth: `Authorization: Bearer $CRON_SECRET` (Vercel Cron sends it when the
 * env var is set). Without CRON_SECRET the route is disabled. Reads with the
 * service role; only names + the task go to Telegram, never phone/email.
 */
function authorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim()
  if (!secret) return false
  const got = Buffer.from(req.headers.get('authorization') ?? '')
  const want = Buffer.from(`Bearer ${secret}`)
  return got.length === want.length && timingSafeEqual(got, want)
}

const appUrl = () => `${(process.env.APP_URL || 'https://minhviettravel.com').replace(/\/$/, '')}/admin/leads`

export async function GET(req: NextRequest) {
  if (!process.env.CRON_SECRET) return NextResponse.json({ ok: false, error: 'CRON_SECRET chưa được cấu hình' }, { status: 503 })
  if (!authorized(req)) return NextResponse.json({ ok: false }, { status: 401 })
  const db = getLeadDatabaseEnv()
  if (!db) return NextResponse.json({ ok: false, error: 'Thiếu cấu hình database' }, { status: 503 })

  const admin = getAdminSupabaseClient() as unknown as SupabaseClient
  const soonMode = req.nextUrl.searchParams.get('kieu') === 'sap-han'
  const now = new Date()
  // Digest: everything due before the end of the coming Vietnam day; soon: next 2 hours.
  const until = soonMode ? new Date(now.getTime() + SOON_WINDOW_MS) : new Date(now.getTime() + 24 * 60 * 60 * 1000)

  const { data, error } = await admin
    .from('form_submissions')
    .select('id, full_name, payload, next_action, next_action_due_at, next_action_reminded_for, assigned_to')
    .eq('website_id', db.websiteId)
    .neq('status', 'SPAM')
    .not('sales_stage', 'in', '(won,lost)')
    .is('duplicate_of', null)
    .not('next_action_due_at', 'is', null)
    .lte('next_action_due_at', until.toISOString())
    .order('next_action_due_at', { ascending: true })
    .limit(500)
  if (error) {
    console.error('[nhac-viec-khach] query failed', { code: error.code })
    return NextResponse.json({ ok: false, error: 'query failed' }, { status: 500 })
  }

  const rows = (data ?? []) as Record<string, unknown>[]
  const leads: (ReminderLead & { remindedFor: string })[] = rows.map((r) => {
    const p = (r.payload && typeof r.payload === 'object' ? r.payload : {}) as Record<string, unknown>
    return {
      id: String(r.id),
      fullName: String(r.full_name ?? ''),
      service: String(p.serviceInterestLabel ?? p.serviceInterest ?? ''),
      nextAction: String(r.next_action ?? ''),
      dueAt: String(r.next_action_due_at ?? ''),
      assignedTo: String(r.assigned_to ?? ''),
      remindedFor: String(r.next_action_reminded_for ?? ''),
    }
  })

  const assigneeIds = [...new Set(leads.map((l) => l.assignedTo).filter(Boolean))]
  const names: Record<string, string> = {}
  if (assigneeIds.length) {
    const { data: profiles } = await admin.from('user_profiles').select('id, display_name').in('id', assigneeIds)
    for (const p of (profiles ?? []) as { id: string; display_name: string }[]) names[p.id] = p.display_name
  }

  const telegram = getTelegramConfig()
  const { overdue, today, soon } = bucketReminders(leads, now)
  const sent = { telegram: 0, email: 0, soon: 0 }

  if (soonMode) {
    for (const l of soon) {
      const lead = leads.find((x) => x.id === l.id)
      if (!lead || (lead.remindedFor && new Date(lead.remindedFor).getTime() === new Date(lead.dueAt).getTime())) continue
      if (telegram) {
        await sendTelegramMessage(telegram, buildSoonTelegram(l, names[l.assignedTo] ?? '', appUrl())).then(
          () => (sent.telegram += 1),
          (e) => console.error('[nhac-viec-khach] telegram failed', { message: e instanceof Error ? e.message : 'unknown' }),
        )
      }
      await admin.from('form_submissions').update({ next_action_reminded_for: l.dueAt }).eq('id', l.id)
      sent.soon += 1
    }
    return NextResponse.json({ ok: true, mode: 'sap-han', telegramConfigured: Boolean(telegram), ...sent })
  }

  const digest = buildDigestTelegram(overdue, today, names, appUrl())
  if (digest && telegram) {
    await sendTelegramMessage(telegram, digest).then(
      () => (sent.telegram = 1),
      (e) => console.error('[nhac-viec-khach] telegram failed', { message: e instanceof Error ? e.message : 'unknown' }),
    )
  }

  // One personal email per assignee. With the default Resend sender
  // (no verified domain) Resend only delivers to the account owner, so
  // this is best effort; Telegram stays the main channel.
  const resendKey = process.env.RESEND_API_KEY?.trim()
  if (resendKey) {
    const provider = new ResendEmailProvider(resendKey, process.env.LEADS_EMAIL_FROM || DEFAULT_LEADS_EMAIL_FROM)
    const overdueBy = groupByAssignee(overdue)
    const todayBy = groupByAssignee(today)
    for (const id of assigneeIds) {
      const mail = buildPersonalDigestEmail(names[id] ?? '', overdueBy.get(id) ?? [], todayBy.get(id) ?? [], `${appUrl()}?phu_trach=me`)
      if (!mail) continue
      const { data: user } = await admin.auth.admin.getUserById(id)
      const to = user?.user?.email
      if (!to) continue
      await provider.send({ to, subject: mail.subject, html: mail.html }).then(
        () => (sent.email += 1),
        () => console.error('[nhac-viec-khach] email failed'),
      )
    }
  }

  return NextResponse.json({
    ok: true,
    mode: 'sang',
    telegramConfigured: Boolean(telegram),
    emailConfigured: Boolean(process.env.RESEND_API_KEY),
    overdue: overdue.length,
    today: today.length,
    ...sent,
  })
}
