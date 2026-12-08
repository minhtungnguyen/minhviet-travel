'use server'

import { revalidatePath } from 'next/cache'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { newRequestId } from '@/shared/http/request-id'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { INTERACTION_LABEL, isInteractionKind, isSalesStage, SALES_STAGE_LABEL, type InteractionKind, type SalesStage } from '@/lib/leads/admin-leads'
import { leadClient } from '@/app/admin/leads/load'

export type LeadActionResult = { ok: boolean; message: string }

const NO_PERMISSION: LeadActionResult = { ok: false, message: 'Bạn không có quyền xử lý yêu cầu tư vấn.' }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type Actor = Awaited<ReturnType<typeof resolveActor>>

async function update(
  id: string,
  patch: Record<string, unknown> | ((actor: Actor) => Record<string, unknown>),
  action: string,
  message: string,
  opts: { permission?: string; reason?: string } = {},
): Promise<LeadActionResult> {
  try {
    if (!UUID.test(id)) return { ok: false, message: 'Mã yêu cầu không hợp lệ.' }
    const actor = await resolveActor()
    if (!hasPermission(actor, 'forms.submission.read')) return NO_PERMISSION
    if (opts.permission && !hasPermission(actor, opts.permission)) return { ok: false, message: 'Bạn không có quyền giao khách cho người khác.' }
    const fields = typeof patch === 'function' ? patch(actor) : patch
    const client = await leadClient()
    const { data, error } = await client
      .from('form_submissions')
      .update({ ...fields, updated_at: new Date().toISOString() })
      .eq('id', id)
      .eq('website_id', cmsWebsiteId())
      .select('id')
    if (error) throw new Error(error.message)
    if (!data || data.length === 0) return { ok: false, message: 'Không tìm thấy yêu cầu hoặc bạn không có quyền sửa.' }
    await recordAuditLog({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      websiteId: cmsWebsiteId(),
      action,
      entityType: 'form_submission',
      entityId: id,
      requestId: newRequestId(),
      source: 'admin-ui',
      reason: opts.reason,
    })
    revalidatePath('/admin/leads')
    return { ok: true, message }
  } catch (error) {
    const text = error instanceof Error ? error.message : ''
    if (/giao khách/.test(text)) return { ok: false, message: 'Bạn không có quyền giao khách cho người khác.' }
    return { ok: false, message: text || 'Có lỗi xảy ra.' }
  }
}

export async function setLeadReadAction(id: string, isRead: boolean): Promise<LeadActionResult> {
  return update(id, { is_read: isRead }, isRead ? 'lead.read' : 'lead.unread', isRead ? 'Đã đánh dấu đã đọc.' : 'Đã đánh dấu chưa đọc.')
}

/** Moving a lead along the pipeline also marks it read: someone has handled it. */
export async function setLeadStageAction(id: string, stage: SalesStage): Promise<LeadActionResult> {
  if (!isSalesStage(stage)) return { ok: false, message: 'Giai đoạn không hợp lệ.' }
  return update(id, { sales_stage: stage, is_read: true }, `lead.stage.${stage}`, `Đã chuyển sang "${SALES_STAGE_LABEL[stage]}".`)
}

/** Spam keeps the row (nothing is deleted) and only hides it from the normal tabs. */
export async function setLeadSpamAction(id: string, spam: boolean): Promise<LeadActionResult> {
  return update(
    id,
    spam ? { status: 'SPAM', is_read: true } : { status: 'NEW' },
    spam ? 'lead.spam' : 'lead.unspam',
    spam ? 'Đã chuyển vào Spam.' : 'Đã đưa ra khỏi Spam.',
  )
}

/** Giao khách (needs forms.submission.assign). `assignee` null = trả về "Chưa giao". The DB stamps who/when (migration 0035). */
export async function assignLeadAction(id: string, assignee: string | null): Promise<LeadActionResult> {
  if (assignee !== null && !UUID.test(assignee)) return { ok: false, message: 'Người phụ trách không hợp lệ.' }
  return update(id, { assigned_to: assignee }, assignee ? 'lead.assign' : 'lead.unassign', assignee ? 'Đã giao khách.' : 'Đã bỏ giao, khách về mục Chưa giao.', {
    permission: 'forms.submission.assign',
    reason: assignee ? `giao cho ${assignee}` : undefined,
  })
}

/** Nhận khách: take an unassigned lead for oneself (allowed by policies/0022 only in "claim" mode or with assign permission). */
export async function claimLeadAction(id: string): Promise<LeadActionResult> {
  return update(id, (actor) => ({ assigned_to: actor.userId, is_read: true }), 'lead.claim', 'Đã nhận khách. Khách này giờ do bạn phụ trách.')
}

/**
 * Bước tiếp theo + hạn xử lý. Empty text clears both. `dueIso` comes from the
 * browser (its local time converted to ISO); it must be a valid date.
 */
export async function setNextActionAction(id: string, text: string, dueIso: string | null): Promise<LeadActionResult> {
  const nextAction = text.trim().slice(0, 300)
  let due: string | null = null
  if (nextAction && dueIso) {
    const d = new Date(dueIso)
    if (Number.isNaN(d.getTime())) return { ok: false, message: 'Hạn xử lý không hợp lệ.' }
    due = d.toISOString()
  }
  if (!nextAction) return update(id, { next_action: null, next_action_due_at: null }, 'lead.next_action.clear', 'Đã xóa bước tiếp theo.')
  if (!due) return { ok: false, message: 'Vui lòng chọn hạn xử lý cho bước tiếp theo.' }
  return update(id, { next_action: nextAction, next_action_due_at: due, is_read: true }, 'lead.next_action.set', 'Đã lưu bước tiếp theo.')
}

/** Ghi lại một cuộc gọi / Zalo / email / gặp mặt / ghi chú. Append-only (policies/0023). */
export async function addLeadInteractionAction(id: string, kind: InteractionKind, body: string): Promise<LeadActionResult> {
  try {
    if (!UUID.test(id)) return { ok: false, message: 'Mã yêu cầu không hợp lệ.' }
    if (!isInteractionKind(kind)) return { ok: false, message: 'Loại ghi chú không hợp lệ.' }
    const text = body.trim()
    if (!text) return { ok: false, message: 'Vui lòng nhập nội dung.' }
    if (text.length > 4000) return { ok: false, message: 'Nội dung tối đa 4.000 ký tự.' }
    const actor = await resolveActor()
    if (!hasPermission(actor, 'forms.submission.read')) return NO_PERMISSION
    const client = await leadClient()
    const { error } = await client.from('lead_interactions').insert({ submission_id: id, kind, body: text, created_by: actor.userId })
    if (error) return { ok: false, message: 'Không lưu được. Có thể bạn không phụ trách khách này.' }
    await client.from('form_submissions').update({ is_read: true }).eq('id', id)
    await recordAuditLog({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      websiteId: cmsWebsiteId(),
      action: `lead.interaction.${kind}`,
      entityType: 'form_submission',
      entityId: id,
      requestId: newRequestId(),
      source: 'admin-ui',
    })
    revalidatePath('/admin/leads')
    return { ok: true, message: `Đã ghi "${INTERACTION_LABEL[kind]}".` }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' }
  }
}
