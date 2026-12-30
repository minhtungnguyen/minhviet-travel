'use server'

import { revalidatePath } from 'next/cache'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { newRequestId } from '@/shared/http/request-id'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { leadClient } from '@/app/admin/leads/load'
import { isMissingWorkTable } from '@/app/admin/viec/load'
import { isUuid } from '@/lib/leads/admin-leads'
import { WORK_PATH, workItemInputSchema, type WorkItemInput, type WorkStatus } from '@/lib/work-items/work-items'

export type WorkActionResult = { ok: boolean; message: string }

type Client = Awaited<ReturnType<typeof leadClient>>
type Actor = Awaited<ReturnType<typeof resolveActor>>
type DbError = { code?: string; message: string }

function explain(error: DbError): string {
  if (isMissingWorkTable(error)) return 'Bảng việc chưa được bật trên cơ sở dữ liệu.'
  if (/giao việc/.test(error.message)) return 'Bạn không có quyền giao việc cho người khác.'
  if (error.code === '42501') return 'Không lưu được. Có thể bạn không phụ trách khách này.'
  console.error('[viec]', { code: error.code })
  return 'Không lưu được, vui lòng thử lại.'
}

/** Permission, then the write under the caller's own RLS, then the audit line. The text of the work is never logged. */
async function save(action: string, message: string, write: (client: Client, actor: Actor) => PromiseLike<{ data: unknown; error: DbError | null }>): Promise<WorkActionResult> {
  try {
    const actor = await resolveActor()
    if (!hasPermission(actor, 'forms.submission.read')) return { ok: false, message: 'Bạn không có quyền xử lý việc của khách.' }
    const { data, error } = await write(await leadClient(), actor)
    if (error) return { ok: false, message: explain(error) }
    const id = (data as { id: string }[] | null)?.[0]?.id
    if (!id) return { ok: false, message: 'Không tìm thấy việc này, hoặc bạn không có quyền sửa.' }
    await recordAuditLog({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      websiteId: cmsWebsiteId(),
      action,
      entityType: 'work_item',
      entityId: id,
      requestId: newRequestId(),
      source: 'admin-ui',
    })
    revalidatePath(WORK_PATH)
    revalidatePath('/admin/leads')
    revalidatePath('/admin')
    return { ok: true, message }
  } catch (error) {
    console.error('[viec]', error instanceof Error ? error.message : 'unknown')
    return { ok: false, message: 'Có lỗi xảy ra, vui lòng thử lại.' }
  }
}

const bad = (message = 'Thông tin chưa hợp lệ.'): WorkActionResult => ({ ok: false, message })

export async function createWorkItemAction(input: WorkItemInput): Promise<WorkActionResult> {
  const parsed = workItemInputSchema.safeParse(input)
  if (!parsed.success) return bad(parsed.error.issues[0]?.message)
  const v = parsed.data
  return save('work_item.create', 'Đã ghi việc.', (client) =>
    client
      .from('work_items')
      .insert({
        website_id: cmsWebsiteId(),
        kind: v.kind,
        title: v.title,
        quote: v.quote || null,
        customer_name: v.leadId ? null : v.customerName || null,
        submission_id: v.leadId || null,
        source: 'manual',
        source_label: v.sourceLabel || null,
        due_at: new Date(v.dueAt).toISOString(),
        assigned_to: v.assignedTo || null,
      })
      .select('id'),
  )
}

/** Quote, place and lead stay as first written (policies/0056). */
export async function updateWorkItemAction(id: string, input: WorkItemInput): Promise<WorkActionResult> {
  const parsed = workItemInputSchema.safeParse(input)
  if (!isUuid(id) || !parsed.success) return bad(parsed.error?.issues[0]?.message)
  const v = parsed.data
  return save('work_item.update', 'Đã lưu.', (client) =>
    client
      .from('work_items')
      .update({
        kind: v.kind,
        title: v.title,
        ...(v.leadId ? {} : { customer_name: v.customerName || null }),
        due_at: new Date(v.dueAt).toISOString(),
        assigned_to: v.assignedTo || null,
      })
      .eq('id', id)
      .eq('website_id', cmsWebsiteId())
      .select('id'),
  )
}

const CLOSE_MESSAGE: Record<WorkStatus, string> = { done: 'Đã đánh dấu xong.', cancelled: 'Đã bỏ việc này.', open: 'Đã mở lại.' }

export async function setWorkStatusAction(id: string, status: WorkStatus, note = ''): Promise<WorkActionResult> {
  if (!isUuid(id) || !(status in CLOSE_MESSAGE)) return bad()
  const text = note.trim()
  if (text.length > 500) return bad('Kết quả tối đa 500 ký tự.')
  return save(`work_item.${status}`, CLOSE_MESSAGE[status], (client) =>
    client
      .from('work_items')
      .update({ status, result_note: status === 'open' ? null : text || null })
      .eq('id', id)
      .eq('website_id', cmsWebsiteId())
      .select('id'),
  )
}

/** "Nhận việc": only while nobody has it. */
export async function claimWorkItemAction(id: string): Promise<WorkActionResult> {
  if (!isUuid(id)) return bad()
  return save('work_item.claim', 'Bạn đã nhận việc này.', (client, actor) =>
    client.from('work_items').update({ assigned_to: actor.userId }).eq('id', id).eq('website_id', cmsWebsiteId()).is('assigned_to', null).eq('status', 'open').select('id'),
  )
}
