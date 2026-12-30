import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { ActorContext } from '@/shared/auth/guards'
import { hasPermission } from '@/shared/auth/guards'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { isSelfApprovalExempt } from '@/lib/pipelines/evaluate'
import { readLatestStepActions } from '@/modules/pipelines/infrastructure/pipeline-history'
import { OPEN_STAGES } from '@/lib/leads/admin-leads'
import { isMissingWorkTable } from '@/app/admin/viec/load'
import { rowToWorkItem, WORK_PATH } from '@/lib/work-items/work-items'
import {
  buildGroup,
  endOfVnDay,
  firstContactDue,
  isOverdue,
  stepDue,
  LEAD_FIRST_CONTACT_MINUTES,
  type MyWorkGroup,
  type MyWorkItem,
} from '@/lib/my-work/my-work'

/**
 * Reads everything with the person's own session (RLS + permission keys),
 * so nobody sees work they could not open anyway. Each block is optional:
 * a missing permission or an older database just leaves the group out.
 */

type Row = Record<string, unknown>
const str = (v: unknown) => (typeof v === 'string' ? v : '')
const STEP_ACTIONS = ['content.article.in_review', 'content.article.approved', 'content.article.returned', 'content.article.draft']

async function safe<T>(label: string, run: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await run()
  } catch (error) {
    console.error(`[viec-cua-toi] ${label}`, error instanceof Error ? error.message : error)
    return fallback
  }
}

async function articles(db: SupabaseClient, status: string) {
  const { data, error } = await db
    .from('content_articles')
    .select('id, title, created_by, updated_at')
    .eq('website_id', cmsWebsiteId())
    .eq('status', status)
    .is('deleted_at', null)
    .order('updated_at', { ascending: true })
    .limit(200)
  if (error) throw error
  return (data ?? []) as Row[]
}

export async function loadMyWork(actor: ActorContext, now: Date = new Date()): Promise<MyWorkGroup[]> {
  const db = (await getServerSupabaseClient()) as unknown as SupabaseClient
  const groups: (MyWorkGroup | null)[] = []
  const can = (key: string) => hasPermission(actor, key)
  const exempt = isSelfApprovalExempt(actor)

  // Bài chờ duyệt: not the person's own post (unless Quản trị viên). Deadline = 1 working day after "Gửi duyệt".
  if (can('content.article.review')) {
    groups.push(
      await safe(
        'review',
        async () => {
          const rows = (await articles(db, 'IN_REVIEW')).filter((r) => exempt || str(r.created_by) !== actor.userId)
          const steps = await readLatestStepActions('content_article', rows.map((r) => str(r.id)), ['content.article.in_review'])
          const items: MyWorkItem[] = rows.map((r) => {
            const dueAt = stepDue(steps.get(str(r.id))?.createdAt ?? str(r.updated_at))
            return { id: str(r.id), title: str(r.title), href: `/admin/tin-tuc/${str(r.id)}`, dueAt, overdue: isOverdue(dueAt, now) }
          })
          return buildGroup('review', '/admin/tin-tuc?trangThai=IN_REVIEW', items)
        },
        null,
      ),
    )
  }

  if (can('content.article.publish')) {
    groups.push(
      await safe(
        'publish',
        async () => {
          const rows = await articles(db, 'APPROVED')
          const steps = await readLatestStepActions('content_article', rows.map((r) => str(r.id)), ['content.article.approved'])
          const items: MyWorkItem[] = rows.map((r) => {
            const dueAt = stepDue(steps.get(str(r.id))?.createdAt ?? str(r.updated_at))
            return { id: str(r.id), title: str(r.title), href: `/admin/tin-tuc/${str(r.id)}`, dueAt, overdue: isOverdue(dueAt, now) }
          })
          return buildGroup('publish', '/admin/tin-tuc?trangThai=APPROVED', items)
        },
        null,
      ),
    )
  }

  // My drafts whose last step was "Trả lại người viết": show the reason.
  if (can('content.article.update')) {
    groups.push(
      await safe(
        'returned',
        async () => {
          const rows = (await articles(db, 'DRAFT')).filter((r) => str(r.created_by) === actor.userId)
          const steps = await readLatestStepActions('content_article', rows.map((r) => str(r.id)), STEP_ACTIONS)
          const items: MyWorkItem[] = rows
            .filter((r) => steps.get(str(r.id))?.action === 'content.article.returned')
            .map((r) => {
              const step = steps.get(str(r.id))!
              const dueAt = stepDue(step.createdAt)
              return { id: str(r.id), title: str(r.title), href: `/admin/tin-tuc/${str(r.id)}`, dueAt, overdue: isOverdue(dueAt, now), note: step.reason ? `Lý do: ${step.reason}` : undefined }
            })
          return buildGroup('returned', '/admin/tin-tuc?trangThai=DRAFT', items)
        },
        null,
      ),
    )
  }

  if (can('ai_import.approve')) {
    groups.push(
      await safe(
        'ai_import',
        async () => {
          const { data, error } = await db.from('ai_import_jobs').select('id, source_files, finished_at, updated_at').eq('status', 'ready').order('finished_at', { ascending: true }).limit(100)
          if (error) throw error
          const items: MyWorkItem[] = ((data ?? []) as Row[]).map((r) => {
            const files = Array.isArray(r.source_files) ? (r.source_files as { name?: string }[]) : []
            const dueAt = stepDue(str(r.finished_at) || str(r.updated_at))
            return {
              id: str(r.id),
              title: files[0]?.name ? `${files[0].name}${files.length > 1 ? ` (+${files.length - 1} file)` : ''}` : 'Việc nhập bằng AI',
              href: `/admin/nhap-ai/${str(r.id)}`,
              dueAt,
              overdue: isOverdue(dueAt, now),
            }
          })
          return buildGroup('ai_import', '/admin/nhap-ai', items)
        },
        null,
      ),
    )
  }

  if (can('forms.submission.read')) {
    const open = `(${OPEN_STAGES.join(',')})`
    const leadBase = () =>
      db
        .from('form_submissions')
        .select('id, full_name, created_at, next_action, next_action_due_at, last_contacted_at, sales_stage')
        .eq('website_id', cmsWebsiteId())
        .neq('status', 'SPAM')
        .is('duplicate_of', null)
        .filter('sales_stage', 'in', open)

    // Promises and tasks of mine: due today, overdue, or with no date (migration 0082).
    groups.push(
      await safe(
        'promises',
        async () => {
          const { data, error } = await db
            .from('work_items')
            .select('id, title, customer_name, source_label, due_at, lead:form_submissions(full_name)')
            .eq('website_id', cmsWebsiteId())
            .eq('status', 'open')
            .eq('assigned_to', actor.userId)
            .or(`due_at.is.null,due_at.lte.${endOfVnDay(now).toISOString()}`)
            .order('due_at')
            .limit(200)
          if (isMissingWorkTable(error)) return null
          if (error) throw error
          const items: MyWorkItem[] = ((data ?? []) as Row[]).map(rowToWorkItem).map((w) => ({
            id: w.id,
            title: w.title,
            href: `${WORK_PATH}?phu_trach=me&q=${encodeURIComponent(w.title.slice(0, 80))}`,
            dueAt: w.dueAt || null,
            overdue: isOverdue(w.dueAt, now),
            note: [w.customerName, w.sourceLabel].filter(Boolean).join(' · ') || undefined,
          }))
          return buildGroup('promises', `${WORK_PATH}?phu_trach=me`, items)
        },
        null,
      ),
    )

    // Care steps due today or overdue, assigned to me.
    groups.push(
      await safe(
        'leads_due',
        async () => {
          const { data, error } = await leadBase().eq('assigned_to', actor.userId).not('next_action_due_at', 'is', null).lte('next_action_due_at', endOfVnDay(now).toISOString()).order('next_action_due_at').limit(200)
          if (error) throw error
          const items: MyWorkItem[] = ((data ?? []) as Row[]).map((r) => ({
            id: str(r.id),
            title: str(r.full_name) || 'Khách',
            href: `/admin/leads?phu_trach=me&q=${encodeURIComponent(str(r.full_name))}`,
            dueAt: str(r.next_action_due_at),
            overdue: isOverdue(str(r.next_action_due_at), now),
            note: str(r.next_action) || undefined,
          }))
          return buildGroup('leads_due', '/admin/leads?phu_trach=me&qua_han=1', items)
        },
        null,
      ),
    )

    // New leads assigned to me, never contacted, older than 30 minutes.
    groups.push(
      await safe(
        'leads_new',
        async () => {
          const cutoff = new Date(now.getTime() - LEAD_FIRST_CONTACT_MINUTES * 60_000).toISOString()
          const { data, error } = await leadBase().eq('assigned_to', actor.userId).eq('sales_stage', 'new').is('last_contacted_at', null).lte('created_at', cutoff).order('created_at').limit(200)
          if (error) throw error
          const items: MyWorkItem[] = ((data ?? []) as Row[]).map((r) => {
            const dueAt = firstContactDue(str(r.created_at))
            return { id: str(r.id), title: str(r.full_name) || 'Khách', href: `/admin/leads?phu_trach=me&q=${encodeURIComponent(str(r.full_name))}`, dueAt, overdue: isOverdue(dueAt, now), note: 'Gọi hoặc nhắn khách trong 30 phút' }
          })
          return buildGroup('leads_new', '/admin/leads?giai_doan=new&phu_trach=me', items)
        },
        null,
      ),
    )

    if (can('forms.submission.assign')) {
      groups.push(
        await safe(
          'leads_unassigned',
          async () => {
            const { data, error } = await leadBase().is('assigned_to', null).order('created_at').limit(200)
            if (error) throw error
            const items: MyWorkItem[] = ((data ?? []) as Row[]).map((r) => {
              const dueAt = firstContactDue(str(r.created_at))
              return { id: str(r.id), title: str(r.full_name) || 'Khách', href: `/admin/leads?phu_trach=none&q=${encodeURIComponent(str(r.full_name))}`, dueAt, overdue: isOverdue(dueAt, now), note: 'Chưa có người phụ trách' }
            })
            return buildGroup('leads_unassigned', '/admin/leads?phu_trach=none', items)
          },
          null,
        ),
      )
    }
  }

  return groups.filter((g): g is MyWorkGroup => g !== null)
}
