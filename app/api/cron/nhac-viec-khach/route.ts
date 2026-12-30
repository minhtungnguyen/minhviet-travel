import { NextResponse, type NextRequest } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { timingSafeEqual } from 'node:crypto'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'
import { getLeadDatabaseEnv } from '@/shared/env'
import { getOpsTelegramConfig, getTelegramConfig, sendTelegramMessage } from '@/lib/telegram'
import { ResendEmailProvider } from '@/integrations/email/providers/resend-provider'
import { DEFAULT_LEADS_EMAIL_FROM } from '@/lib/leads/lead-channels'
import {
  bucketReminders,
  buildDigestTelegram,
  buildPersonalDigestEmail,
  buildSoonTelegram,
  groupByAssignee,
  SOON_WINDOW_MS,
  workReminder,
  type ReminderLead,
} from '@/lib/leads/lead-reminders'
import { buildWorkflowDigestTelegram } from '@/lib/my-work/workflow-digest'
import { isMissingWorkTable } from '@/app/admin/viec/load'
import { rowToWorkItem, WORK_PATH } from '@/lib/work-items/work-items'
import { endOfVnDay, isOverdue, sortWork, stepDue, type MyWorkItem } from '@/lib/my-work/my-work'
import { CHANNEL_SPECS, isShareChannel } from '@/lib/share-kit/share-kit'
import { readLatestStepActions } from '@/modules/pipelines/infrastructure/pipeline-history'

export const dynamic = 'force-dynamic'

/**
 * Nhắc việc chăm sóc khách (CRM tháng 1, PR 5).
 *
 *   GET /api/cron/nhac-viec-khach            morning digest (vercel.json, 07:30 giờ VN):
 *                                            Telegram group + one email per staff member,
 *                                            plus (P2a) one Telegram note for bài viết /
 *                                            Nhập bằng AI waiting for review or the writer
 *                                            Both modes also list "Lời hứa & việc cần làm" (0082)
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

const siteUrl = () => (process.env.APP_URL || 'https://minhviettravel.com').replace(/\/$/, '')
const appUrl = () => `${siteUrl()}/admin/leads`
const workUrl = () => `${siteUrl()}${WORK_PATH}`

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
  const leads: Due[] = rows.map((r) => {
    const p = (r.payload && typeof r.payload === 'object' ? r.payload : {}) as Record<string, unknown>
    return {
      id: String(r.id),
      fullName: String(r.full_name ?? ''),
      service: String(p.serviceInterestLabel ?? p.serviceInterest ?? ''),
      nextAction: String(r.next_action ?? ''),
      dueAt: String(r.next_action_due_at ?? ''),
      assignedTo: String(r.assigned_to ?? ''),
      remindedFor: String(r.next_action_reminded_for ?? ''),
      table: 'form_submissions',
    }
  })
  leads.push(...(await dueWorkItems(admin, db.websiteId, until)))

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
        await sendTelegramMessage(telegram, buildSoonTelegram(l, names[l.assignedTo] ?? '', lead.table === 'work_items' ? workUrl() : appUrl())).then(
          () => (sent.telegram += 1),
          (e) => console.error('[nhac-viec-khach] telegram failed', { message: e instanceof Error ? e.message : 'unknown' }),
        )
      }
      if (lead.table === 'work_items') await admin.from('work_items').update({ reminded_for: l.dueAt }).eq('id', l.id)
      else await admin.from('form_submissions').update({ next_action_reminded_for: l.dueAt }).eq('id', l.id)
      sent.soon += 1
    }
    return NextResponse.json({ ok: true, mode: 'sap-han', telegramConfigured: Boolean(telegram), ...sent })
  }

  const hasWork = leads.some((l) => l.table === 'work_items')
  const digest = buildDigestTelegram(overdue, today, names, appUrl(), hasWork ? workUrl() : undefined)
  if (digest && telegram) {
    await sendTelegramMessage(telegram, digest).then(
      () => (sent.telegram = 1),
      (e) => console.error('[nhac-viec-khach] telegram failed', { message: e instanceof Error ? e.message : 'unknown' }),
    )
  }

  // Bài viết + Nhập bằng AI waiting for someone (P2a). Separate message, titles only.
  const workflow = await workflowDigest(admin, db.websiteId, now)
  // Workflow bulletin goes to "Nhóm Vận hành" (falls back to the lead group).
  const opsTelegram = getOpsTelegramConfig()
  if (workflow && opsTelegram) {
    await sendTelegramMessage(opsTelegram, workflow).then(
      () => (sent.telegram += 1),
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
      const mail = buildPersonalDigestEmail(names[id] ?? '', overdueBy.get(id) ?? [], todayBy.get(id) ?? [], `${appUrl()}?phu_trach=me`, hasWork ? `${workUrl()}?phu_trach=me` : undefined)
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
    opsGroupSeparate: Boolean(process.env.TELEGRAM_OPS_CHAT_ID?.trim()),
    emailConfigured: Boolean(process.env.RESEND_API_KEY),
    overdue: overdue.length,
    today: today.length,
    ...sent,
  })
}

type Due = ReminderLead & { remindedFor: string; table: 'form_submissions' | 'work_items' }

/** Open promises and tasks due before `until`. A problem here never stops the lead reminders. */
async function dueWorkItems(admin: SupabaseClient, websiteId: string, until: Date): Promise<Due[]> {
  const { data, error } = await admin
    .from('work_items')
    .select('id, kind, title, customer_name, source_label, due_at, assigned_to, reminded_for, lead:form_submissions(full_name)')
    .eq('website_id', websiteId)
    .eq('status', 'open')
    .not('due_at', 'is', null)
    .lte('due_at', until.toISOString())
    .order('due_at', { ascending: true })
    .limit(500)
  if (error) {
    if (!isMissingWorkTable(error)) console.error('[nhac-viec-khach] work items failed', { code: error.code })
    return []
  }
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({ ...workReminder(rowToWorkItem(r)), remindedFor: String(r.reminded_for ?? ''), table: 'work_items' }))
}

/** Articles waiting for review / publishing / the writer, and AI Import jobs waiting for approval. */
async function workflowDigest(admin: SupabaseClient, websiteId: string, now: Date): Promise<string | null> {
  try {
    const { data: articles, error } = await admin
      .from('content_articles')
      .select('id, title, status, updated_at')
      .eq('website_id', websiteId)
      .in('status', ['IN_REVIEW', 'APPROVED', 'DRAFT'])
      .is('deleted_at', null)
      .limit(500)
    if (error) throw error
    const rows = (articles ?? []) as { id: string; title: string; status: string; updated_at: string }[]
    const steps = await readLatestStepActions(
      'content_article',
      rows.map((r) => r.id),
      ['content.article.in_review', 'content.article.approved', 'content.article.returned', 'content.article.draft'],
    )
    const item = (r: { id: string; title: string; updated_at: string }, enteredAt: string | undefined): MyWorkItem => {
      const dueAt = stepDue(enteredAt ?? r.updated_at)
      return { id: r.id, title: r.title, href: '', dueAt, overdue: isOverdue(dueAt, now) }
    }
    const review = rows.filter((r) => r.status === 'IN_REVIEW').map((r) => item(r, steps.get(r.id)?.createdAt))
    const publish = rows.filter((r) => r.status === 'APPROVED').map((r) => item(r, steps.get(r.id)?.createdAt))
    const returned = rows.filter((r) => r.status === 'DRAFT' && steps.get(r.id)?.action === 'content.article.returned').map((r) => item(r, steps.get(r.id)?.createdAt))

    const { data: jobs } = await admin.from('ai_import_jobs').select('id, source_files, finished_at, updated_at').eq('status', 'ready').limit(200)
    const aiImport = ((jobs ?? []) as { id: string; source_files: unknown; finished_at: string | null; updated_at: string }[]).map((j) => {
      const files = Array.isArray(j.source_files) ? (j.source_files as { name?: string }[]) : []
      const dueAt = stepDue(j.finished_at ?? j.updated_at)
      return { id: j.id, title: files[0]?.name ?? 'Việc nhập bằng AI', href: '', dueAt, overdue: isOverdue(dueAt, now) }
    })
    // AI Truyền thông PR1: approved Share Kit posts nobody has posted yet, and
    // articles whose future "Ngày đăng" is today (they go live by themselves).
    const { data: social } = await admin
      .from('share_kit_posts')
      .select('id, channel, content_title, reviewed_at, updated_at')
      .eq('website_id', websiteId)
      .eq('status', 'approved')
      .order('reviewed_at', { ascending: true })
      .limit(200)
    const socialReady = ((social ?? []) as { id: string; channel: string; content_title: string; reviewed_at: string | null; updated_at: string }[]).map((p) => {
      const dueAt = stepDue(p.reviewed_at ?? p.updated_at)
      const channel = isShareChannel(p.channel) ? CHANNEL_SPECS[p.channel].label : p.channel
      return { id: p.id, title: `${channel}: ${p.content_title}`, href: '', dueAt, overdue: isOverdue(dueAt, now) }
    })
    const { data: upcoming } = await admin
      .from('content_articles')
      .select('id, title, published_at')
      .eq('website_id', websiteId)
      .eq('status', 'PUBLISHED')
      .is('deleted_at', null)
      .gt('published_at', now.toISOString())
      .lte('published_at', endOfVnDay(now).toISOString())
      .order('published_at', { ascending: true })
      .limit(50)
    const vnTime = (iso: string) => new Date(iso).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' })
    const scheduledToday = ((upcoming ?? []) as { id: string; title: string; published_at: string }[]).map((a) => ({
      id: a.id,
      title: `${vnTime(a.published_at)} · ${a.title}`,
      href: '',
      dueAt: null,
      overdue: false,
    }))

    // Trợ lý truyền thông PR3: drafts the AI wrote that nobody has taken further yet.
    const { data: aiJobs } = await admin
      .from('ai_marketing_jobs')
      .select('id, finished_at, updated_at, article:content_articles(title, status)')
      .eq('website_id', websiteId)
      .eq('status', 'ready')
      .order('finished_at', { ascending: true })
      .limit(100)
    const aiDrafts = ((aiJobs ?? []) as { id: string; finished_at: string | null; updated_at: string; article: unknown }[]).flatMap((j) => {
      const article = (Array.isArray(j.article) ? j.article[0] : j.article) as { title?: string; status?: string } | null
      if (!article || article.status !== 'DRAFT') return []
      const dueAt = stepDue(j.finished_at ?? j.updated_at)
      return [{ id: j.id, title: article.title ?? 'Bài nháp AI', href: '', dueAt, overdue: isOverdue(dueAt, now) }]
    })

    const base = (process.env.APP_URL || 'https://minhviettravel.com').replace(/\/$/, '')
    return buildWorkflowDigestTelegram(
      {
        review: sortWork(review),
        publish: sortWork(publish),
        returned: sortWork(returned),
        aiImport: sortWork(aiImport),
        socialReady: sortWork(socialReady),
        scheduledToday,
        aiDrafts: sortWork(aiDrafts),
      },
      `${base}/admin`,
    )
  } catch (error) {
    console.error('[nhac-viec-khach] workflow digest failed', { message: error instanceof Error ? error.message : 'unknown' })
    return null
  }
}
