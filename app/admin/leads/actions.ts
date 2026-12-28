'use server'

import { revalidatePath } from 'next/cache'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { newRequestId } from '@/shared/http/request-id'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { manualChannel, manualSourceLabel, normalizePhone, INTERACTION_LABEL, isInteractionKind, isSalesStage, MAX_DEAL_VALUE, SALES_STAGE_LABEL, type InteractionKind, type ManualChannel, type SalesStage } from '@/lib/leads/admin-leads'
import { findLeadDuplicates, leadClient, loadPipelineConfig, type DuplicateHit } from '@/app/admin/leads/load'
import { notifyLeadAssigned } from '@/lib/leads/lead-assignment-notify'
import { serviceText } from '@/lib/leads/chat-paste'
import { isProductType } from '@/lib/product-tags/product-ref'
import { findPostCodes, normalizePostCode } from '@/lib/share-kit/post-code'
import { findPostByCodes, postUtm } from '@/lib/share-kit/post-lookup'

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

/**
 * Which product the lead is about (migration 0070). Filled automatically
 * when the form was sent from a product page; staff fix or set it here so a
 * won lead counts for "Được đặt nhiều". Empty = no product.
 */
export async function setLeadProductAction(id: string, type: string, key: string): Promise<LeadActionResult> {
  const t = type.trim()
  const k = key.trim().toLowerCase()
  if (!t || !k) return update(id, { product_type: null, product_key: null }, 'lead.product.clear', 'Đã bỏ gắn sản phẩm.')
  if (!isProductType(t) || !/^[a-z0-9_-]{1,160}$/.test(k)) return { ok: false, message: 'Sản phẩm không hợp lệ.' }
  return update(id, { product_type: t, product_key: k }, 'lead.product.set', 'Đã gắn sản phẩm.', { reason: `${t}:${k}` })
}

export async function setLeadReadAction(id: string, isRead: boolean): Promise<LeadActionResult> {
  return update(id, { is_read: isRead }, isRead ? 'lead.read' : 'lead.unread', isRead ? 'Đã đánh dấu đã đọc.' : 'Đã đánh dấu chưa đọc.')
}

/**
 * Moving a lead along the pipeline also marks it read: someone has handled it.
 * "Khách không mua" needs one of the reasons set in Admin (the DB also refuses
 * a lost lead without a reason, policies/0026); leaving that stage clears the
 * reason (migration 0041 trigger).
 */
export async function setLeadStageAction(id: string, stage: SalesStage, reason?: string, note?: string): Promise<LeadActionResult> {
  if (!isSalesStage(stage)) return { ok: false, message: 'Giai đoạn không hợp lệ.' }
  const { labels, lostReasons } = await loadPipelineConfig()
  const label = labels[stage] ?? SALES_STAGE_LABEL[stage]
  if (stage !== 'lost') return update(id, { sales_stage: stage, is_read: true }, `lead.stage.${stage}`, `Đã chuyển sang "${label}".`)
  const lostReason = (reason ?? '').trim()
  if (!lostReason || !lostReasons.includes(lostReason)) return { ok: false, message: 'Vui lòng chọn lý do khách không mua.' }
  const lostNote = (note ?? '').trim().slice(0, 500) || null
  return update(id, { sales_stage: 'lost', lost_reason: lostReason, lost_note: lostNote, is_read: true }, 'lead.stage.lost', `Đã chuyển sang "${label}" (${lostReason}).`, {
    reason: lostReason,
  })
}

/**
 * Giá trị dự kiến của cơ hội (VND). Only CEO, sales managers and system admins
 * (sales.deal_value.manage); RLS checks the same and that the lead is visible.
 * null removes the value. The amount itself is not written to the audit log.
 */
export async function setDealValueAction(id: string, value: number | null): Promise<LeadActionResult> {
  try {
    if (!UUID.test(id)) return { ok: false, message: 'Mã yêu cầu không hợp lệ.' }
    if (value !== null && (!Number.isInteger(value) || value < 0 || value > MAX_DEAL_VALUE)) return { ok: false, message: 'Giá trị không hợp lệ (số nguyên VND, tối đa 100 tỷ).' }
    const actor = await resolveActor()
    if (!hasPermission(actor, 'sales.deal_value.manage')) return { ok: false, message: 'Bạn không có quyền xem hoặc sửa giá trị cơ hội.' }
    const client = await leadClient()
    const { error } =
      value === null
        ? await client.from('lead_deal_values').delete().eq('submission_id', id)
        : await client.from('lead_deal_values').upsert({ submission_id: id, estimated_value: value, currency: 'VND' }, { onConflict: 'submission_id' })
    if (error) return { ok: false, message: 'Không lưu được giá trị. Có thể bạn không được xem khách này.' }
    await recordAuditLog({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      websiteId: cmsWebsiteId(),
      action: value === null ? 'lead.deal_value.clear' : 'lead.deal_value.set',
      entityType: 'form_submission',
      entityId: id,
      requestId: newRequestId(),
      source: 'admin-ui',
    })
    revalidatePath('/admin/leads')
    return { ok: true, message: value === null ? 'Đã xóa giá trị dự kiến.' : 'Đã lưu giá trị dự kiến.' }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' }
  }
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
  const result = await update(id, { assigned_to: assignee }, assignee ? 'lead.assign' : 'lead.unassign', assignee ? 'Đã giao khách.' : 'Đã bỏ giao, khách về mục Chưa giao.', {
    permission: 'forms.submission.assign',
    reason: assignee ? `giao cho ${assignee}` : undefined,
  })
  if (result.ok && assignee) {
    const actor = await resolveActor()
    await notifyLeadAssigned(id, assignee, actor.userId)
  }
  return result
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

export type ManualLeadInput = {
  fullName: string
  phone: string
  email: string
  organization: string
  intent: 'individual' | 'corporate'
  channel: ManualChannel
  /** LEAD_SERVICES key; '' = not chosen. */
  service: string
  /** "Trung Quốc, 6 người, dịp Tết" */
  need: string
  /** The pasted chat, or a short note. */
  message: string
  /** Day the customer wrote (YYYY-MM-DD), so "thứ 7 này" can still be understood later. */
  messagedOn?: string
  /** What to ask back, read from the chat. */
  questions?: string[]
  /** Only used by people who can assign; everyone else always gets the lead themself. */
  assignTo?: string
  nextAction?: string
  nextActionDueIso?: string | null
  /** "Khách đến từ bài nào": the code staff left in the field. undefined = field not checked, so the chat is searched. */
  postCode?: string
}

export type ManualLeadResult = LeadActionResult & { duplicates?: DuplicateHit[]; id?: string }

/**
 * Tạo khách từ chat cá nhân. First call (force=false) only checks duplicates:
 * if the phone/email already exists it returns them and creates nothing, so
 * staff can open the old lead instead. force=true creates anyway (never
 * deletes or merges by itself). Source is recorded as "<kênh> - <tên nhân viên>".
 */
export async function createManualLeadAction(input: ManualLeadInput, force = false): Promise<ManualLeadResult> {
  try {
    const actor = await resolveActor()
    if (!hasPermission(actor, 'forms.submission.read')) return NO_PERMISSION
    const fullName = input.fullName.trim().slice(0, 120)
    const phone = input.phone.trim().slice(0, 30)
    const email = input.email.trim().slice(0, 160)
    const channel = manualChannel(input.channel)
    if (!fullName) return { ok: false, message: 'Vui lòng nhập tên khách (tên Zalo cũng được).' }
    // Khách chưa cho số vẫn tạo được Lead; addLeadPhoneAction adds it later.
    if (phone && normalizePhone(phone).length < 9) return { ok: false, message: 'Số điện thoại cần ít nhất 9 chữ số. Khách chưa cho số thì để trống.' }
    if (input.message.length > 4000) return { ok: false, message: 'Đoạn chat dài quá (tối đa 4.000 ký tự). Chỉ giữ phần khách hỏi mua dịch vụ.' }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, message: 'Email không hợp lệ.' }
    if (!channel) return { ok: false, message: 'Vui lòng chọn kênh khách liên hệ.' }
    if (!actor.organizationId) return { ok: false, message: 'Tài khoản chưa gắn với công ty.' }

    const typedCode = normalizePostCode(input.postCode ?? '')
    const post = await findPostByCodes(input.postCode === undefined ? findPostCodes(input.message) : typedCode ? [typedCode] : [])
    if (input.postCode?.trim() && !post) return { ok: false, message: `Không có bài nào mang mã “${input.postCode.trim().slice(0, 20)}”. Kiểm tra lại hoặc để trống.` }

    if (!force) {
      const duplicates = await findLeadDuplicates(phone, email)
      if (duplicates.length > 0) return { ok: false, message: 'Khách này có thể đã có trong hệ thống.', duplicates }
    }

    const client = await leadClient()
    const { data: me } = await client.from('user_profiles').select('display_name').eq('id', actor.userId).maybeSingle()
    const { data: form, error: formError } = await client.from('forms').select('id').eq('website_id', cmsWebsiteId()).eq('key', 'manual-entry').maybeSingle()
    if (formError || !form) return { ok: false, message: 'Chưa bật tính năng nhập tay (cần chạy migration 0037).' }

    const canAssign = hasPermission(actor, 'forms.submission.assign')
    const assignee = canAssign && input.assignTo && UUID.test(input.assignTo) ? input.assignTo : actor.userId
    let due: string | null = null
    const nextAction = (input.nextAction ?? '').trim().slice(0, 300)
    if (nextAction && input.nextActionDueIso) {
      const d = new Date(input.nextActionDueIso)
      if (!Number.isNaN(d.getTime())) due = d.toISOString()
    }
    if (nextAction && !due) return { ok: false, message: 'Vui lòng chọn hạn cho việc hẹn liên hệ lại.' }

    const { data, error } = await client
      .from('form_submissions')
      .insert({
        organization_id: actor.organizationId,
        website_id: cmsWebsiteId(),
        form_id: (form as { id: string }).id,
        submission_type: input.intent === 'corporate' ? 'corporate' : 'individual',
        full_name: fullName,
        phone,
        email: email || null,
        status: 'NEW',
        sales_stage: 'contacted',
        is_read: true,
        first_channel: channel.attribution,
        last_channel: channel.attribution,
        assigned_to: assignee,
        created_by: actor.userId,
        source_label: manualSourceLabel(channel.key, String((me as { display_name?: string } | null)?.display_name ?? '')),
        next_action: nextAction || null,
        next_action_due_at: due,
        ...(post ? postUtm(post) : {}),
        payload: {
          organization: input.organization.trim().slice(0, 160) || undefined,
          serviceInterestLabel: serviceText(input.service, input.need) || undefined,
          message: input.message.trim() || undefined,
          messagedOn: /^\d{4}-\d{2}-\d{2}$/.test(input.messagedOn ?? '') ? input.messagedOn : undefined,
          askBack: (input.questions ?? []).slice(0, 4).map((q) => String(q).slice(0, 160)).join('\n') || undefined,
          sharePost: post ? `${post.code} · ${post.title}` : undefined,
          formSource: 'manual-entry',
          channel: channel.key,
        },
      })
      .select('id')
    if (error || !data?.[0]) return { ok: false, message: 'Không tạo được khách. Bạn chỉ có thể tạo khách do chính mình phụ trách.' }
    const id = String((data[0] as { id: string }).id)
    await recordAuditLog({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      websiteId: cmsWebsiteId(),
      action: force ? 'lead.manual_create.forced' : 'lead.manual_create',
      entityType: 'form_submission',
      entityId: id,
      requestId: newRequestId(),
      source: 'admin-ui',
      reason: channel.label,
    })
    revalidatePath('/admin/leads')
    return { ok: true, message: 'Đã tạo khách.', id }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' }
  }
}

/** Gộp: mark `id` as a duplicate of the older lead `intoId`. Nothing is deleted; undo with unmergeLeadAction. */
export async function mergeLeadAction(id: string, intoId: string): Promise<LeadActionResult> {
  if (!UUID.test(intoId) || id === intoId) return { ok: false, message: 'Khách gộp vào không hợp lệ.' }
  return update(id, { duplicate_of: intoId, is_read: true }, 'lead.merge', 'Đã gộp vào khách cũ. Bản này vẫn được giữ trong mục Tất cả.', { reason: `gộp vào ${intoId}` })
}

export async function unmergeLeadAction(id: string): Promise<LeadActionResult> {
  return update(id, { duplicate_of: null }, 'lead.unmerge', 'Đã tách ra, khách trở lại danh sách.')
}
