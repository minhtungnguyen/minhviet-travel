'use server'

import { revalidatePath } from 'next/cache'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { newRequestId } from '@/shared/http/request-id'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { isSalesStage, SALES_STAGE_LABEL, type SalesStage } from '@/lib/leads/admin-leads'
import { leadClient } from '@/app/admin/leads/load'

export type LeadActionResult = { ok: boolean; message: string }

const NO_PERMISSION: LeadActionResult = { ok: false, message: 'Bạn không có quyền xử lý yêu cầu tư vấn.' }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function update(id: string, patch: Record<string, unknown>, action: string, message: string): Promise<LeadActionResult> {
  try {
    if (!UUID.test(id)) return { ok: false, message: 'Mã yêu cầu không hợp lệ.' }
    const actor = await resolveActor()
    if (!hasPermission(actor, 'forms.submission.read')) return NO_PERMISSION
    const client = await leadClient()
    const { data, error } = await client
      .from('form_submissions')
      .update({ ...patch, updated_at: new Date().toISOString() })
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
    })
    revalidatePath('/admin/leads')
    return { ok: true, message }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' }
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
