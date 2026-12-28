'use server'

import { revalidatePath } from 'next/cache'
import type { SupabaseClient } from '@supabase/supabase-js'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { newRequestId } from '@/shared/http/request-id'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { todayInVietnam } from '@/lib/group-tours/derive'
import { upcomingHolidayWindows } from '@/lib/group-tours/holidays'
import { AiImportError } from '@/lib/ai-import/ai-error'
import { askClaudeJson, failedSpend } from '@/lib/ai-hub/ask-claude'
import { assertBudget, startRun, updateRun } from '@/lib/ai-hub/run-log'
import { manualChannel, normalizePhone } from '@/lib/leads/admin-leads'
import { ASK_PHONE, CHANNEL_INTERACTION, CHAT_MAX, CHAT_READ_TITLE, chatHistoryText, findChatEmails, findChatPhones, maskChat, replyDeadline } from '@/lib/leads/chat-paste'
import { CHAT_READ_PROMPT, chatReadMessage, chatReadSchema, type ChatRead } from '@/lib/leads/chat-read'
import { addLeadInteractionAction, setNextActionAction, type LeadActionResult } from '@/app/admin/leads/actions'
import { findLeadDuplicates, leadClient, type DuplicateHit } from '@/app/admin/leads/load'
import { findPostCodes, normalizePostCode } from '@/lib/share-kit/post-code'
import { findPostByCodes, type PostRef } from '@/lib/share-kit/post-lookup'

/** "Dán chat, tạo Lead" (owner 27/12/2026). Reading a chat saves nothing about the customer. */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DAY = /^\d{4}-\d{2}-\d{2}$/
const NO_PERMISSION = { ok: false as const, message: 'Bạn không có quyền xử lý yêu cầu tư vấn.' }
const model = () => process.env.AI_SALES_MODEL?.trim() || 'claude-sonnet-5-5'

async function readWithAi(chat: string, messagedOn: string, userId: string): Promise<ChatRead> {
  await assertBudget('ai-sale')
  const runId = await startRun('ai-sale', { title: CHAT_READ_TITLE, createdBy: userId })
  try {
    // askClaudeJson checks the AI switches first.
    const { answer, spend } = await askClaudeJson('ai-sale', {
      model: model(),
      system: CHAT_READ_PROMPT,
      user: chatReadMessage({ chat, messagedOn, holidays: upcomingHolidayWindows(messagedOn) }),
      schema: chatReadSchema,
      maxTokens: 1500,
    })
    await updateRun(runId, { spend, state: 'closed' })
    return answer
  } catch (error) {
    await updateRun(runId, { spend: failedSpend(error), state: 'failed', error: error instanceof Error ? error.message : 'unknown' })
    throw error
  }
}

export type ReadChatResult =
  | { ok: false; message: string }
  | { ok: true; phones: string[]; emails: string[]; duplicates: DuplicateHit[]; post: PostRef | null; read: ChatRead | null; notice: string }

/** Phone and email by code, the need by AI. Without the AI the first two still come back, with the reason. */
export async function readChatAction(input: { chat: string; customerName: string; messagedOn: string }): Promise<ReadChatResult> {
  try {
    const actor = await resolveActor()
    if (!hasPermission(actor, 'forms.submission.read')) return NO_PERMISSION
    const chat = input.chat.trim()
    if (!chat) return { ok: false, message: 'Dán đoạn chat vào ô trước đã.' }
    if (chat.length > CHAT_MAX) return { ok: false, message: `Đoạn chat dài quá (tối đa ${CHAT_MAX.toLocaleString('vi-VN')} ký tự). Chỉ dán phần khách hỏi mua dịch vụ.` }
    const phones = findChatPhones(chat)
    const emails = findChatEmails(chat)
    const [duplicates, post] = await Promise.all([phones[0] || emails[0] ? findLeadDuplicates(phones[0] ?? '', emails[0] ?? '') : [], findPostByCodes(findPostCodes(chat))])
    let read: ChatRead | null = null
    let notice = ''
    if (!hasPermission(actor, 'sales_assistant.run')) notice = 'Tài khoản này chưa có quyền dùng AI. Anh/chị điền dịch vụ và nhu cầu bằng tay.'
    else {
      try {
        read = await readWithAi(maskChat(chat, input.customerName), DAY.test(input.messagedOn) ? input.messagedOn : todayInVietnam(), actor.userId)
      } catch (error) {
        if (!(error instanceof AiImportError)) console.error('[leads] chat read failed', error)
        notice = `Phượng chưa đọc được đoạn này${error instanceof AiImportError ? ` (${error.message.replace(/\.$/, '')})` : ''}. Anh/chị điền dịch vụ và nhu cầu bằng tay, phần còn lại vẫn dùng được.`
      }
    }
    return { ok: true, phones, emails, duplicates, post, read, notice }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' }
  }
}

/** "Ghi vào khách cũ": the chat goes to the care history; a next step already set there is kept. */
export async function addChatToLeadAction(
  id: string,
  input: { channel: string; messagedOn: string; service: string; chat: string; nextAction: string; nextActionDueIso: string | null; postCode?: string },
): Promise<LeadActionResult> {
  const channel = manualChannel(input.channel)
  if (!UUID.test(id) || !channel) return { ok: false, message: 'Khách hoặc kênh liên hệ không hợp lệ.' }
  if (!input.chat.trim() && !input.service.trim()) return { ok: false, message: 'Chưa có đoạn chat hoặc nhu cầu để ghi.' }
  if (input.chat.length > CHAT_MAX) return { ok: false, message: 'Đoạn chat dài quá. Chỉ dán phần khách hỏi mua dịch vụ.' }
  if (!hasPermission(await resolveActor(), 'forms.submission.read')) return NO_PERMISSION
  // Kept in the care history only: this customer already has their own first source.
  const code = normalizePostCode(input.postCode ?? '')
  const post = await findPostByCodes(input.postCode === undefined ? findPostCodes(input.chat) : code ? [code] : [])
  if (input.postCode?.trim() && !post) return { ok: false, message: `Không có bài nào mang mã “${input.postCode.trim().slice(0, 20)}”. Kiểm tra lại hoặc để trống.` }
  const saved = await addLeadInteractionAction(id, CHANNEL_INTERACTION[channel.key], chatHistoryText({ channelLabel: channel.label, messagedOn: DAY.test(input.messagedOn) ? input.messagedOn : '', service: input.service, chat: input.chat, post }))
  if (!saved.ok) return saved
  const client = await leadClient()
  const { data } = await client.from('form_submissions').select('next_action').eq('id', id).maybeSingle()
  const existing = String((data as { next_action?: string } | null)?.next_action ?? '')
  if (existing) return { ok: true, message: `Đã ghi vào khách cũ. Bước tiếp theo đang có được giữ nguyên: “${existing}”.` }
  if (!input.nextAction.trim() || !input.nextActionDueIso) return { ok: true, message: 'Đã ghi vào khách cũ.' }
  const next = await setNextActionAction(id, input.nextAction, input.nextActionDueIso)
  return { ok: true, message: next.ok ? 'Đã ghi vào khách cũ và đặt bước tiếp theo.' : 'Đã ghi vào khách cũ, nhưng chưa đặt được bước tiếp theo.' }
}

/**
 * The database links a lead to its customer record only when the lead is
 * created (trigger link_lead_to_contact, migration 0042). A phone added later
 * needs the same here. Service role, because the record may belong to a lead
 * this person cannot see; the caller has already proved they may edit the lead.
 */
async function linkContact(lead: { id: string; organization_id: string; contact_id: string | null; account_id: string | null; full_name: string }, phone: string, userId: string) {
  const db = getAdminSupabaseClient() as unknown as SupabaseClient
  const check = <T>(r: { data: T; error: { message: string } | null }) => {
    if (r.error) throw new Error(r.error.message)
    return r.data
  }
  type Contact = { id: string; account_id: string | null } | null
  const owner = check(
    await db.from('crm_contacts').select('id, account_id').eq('website_id', cmsWebsiteId()).eq('phone_normalized', normalizePhone(phone)).is('merged_into_id', null).order('created_at').order('id').limit(1).maybeSingle(),
  ) as Contact
  if (lead.contact_id) {
    // Known by email already: complete that record, unless the phone is someone else's.
    if (!owner) check(await db.from('crm_contacts').update({ phone }).eq('id', lead.contact_id).or('phone.is.null,phone.eq.'))
    return
  }
  const contact =
    owner ??
    (check(
      await db.from('crm_contacts').insert({ organization_id: lead.organization_id, website_id: cmsWebsiteId(), full_name: lead.full_name.trim().slice(0, 160) || 'Khách chưa rõ tên', phone, created_by: userId }).select('id, account_id').single(),
    ) as Contact)
  if (!contact) throw new Error('no contact')
  check(await db.from('form_submissions').update({ contact_id: contact.id, account_id: lead.account_id ?? contact.account_id }).eq('id', lead.id).is('contact_id', null))
}

export type AddPhoneResult = LeadActionResult & { duplicates?: DuplicateHit[] }

/** "Bổ sung số": for a lead made before the customer gave a phone. force=false only warns when the phone is already here. */
export async function addLeadPhoneAction(id: string, phoneInput: string, force = false): Promise<AddPhoneResult> {
  try {
    if (!UUID.test(id)) return { ok: false, message: 'Mã yêu cầu không hợp lệ.' }
    const actor = await resolveActor()
    if (!hasPermission(actor, 'forms.submission.read')) return NO_PERMISSION
    const phone = phoneInput.trim().slice(0, 30)
    if (normalizePhone(phone).length < 9) return { ok: false, message: 'Số điện thoại cần ít nhất 9 chữ số.' }
    // Session client: RLS decides whether this person may touch the lead.
    const client = await leadClient()
    const { data } = await client.from('form_submissions').select('id, organization_id, full_name, phone, contact_id, account_id, next_action').eq('id', id).eq('website_id', cmsWebsiteId()).maybeSingle()
    const lead = data as { id: string; organization_id: string; full_name: string; phone: string; contact_id: string | null; account_id: string | null; next_action: string | null } | null
    if (!lead) return { ok: false, message: 'Không tìm thấy yêu cầu hoặc bạn không có quyền sửa.' }
    if (lead.phone.trim()) return { ok: false, message: 'Khách này đã có số điện thoại. Tải lại trang để xem.' }
    if (!force) {
      const duplicates = await findLeadDuplicates(phone, '', id)
      if (duplicates.length > 0) return { ok: false, message: 'Số này đã có trong hệ thống.', duplicates }
    }
    const next = lead.next_action === ASK_PHONE ? { next_action: 'Gọi lại cho khách', next_action_due_at: replyDeadline(new Date()).toISOString() } : {}
    const { data: rows, error } = await client.from('form_submissions').update({ phone, ...next, updated_at: new Date().toISOString() }).eq('id', id).eq('phone', lead.phone).select('id')
    if (error || !rows?.length) return { ok: false, message: 'Không lưu được số. Tải lại trang rồi thử lại.' }
    let linked = true
    try {
      await linkContact(lead, phone, actor.userId)
    } catch (error) {
      linked = false
      console.error('[leads] contact link failed', { id, message: error instanceof Error ? error.message : 'unknown' })
    }
    await recordAuditLog({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      websiteId: cmsWebsiteId(),
      action: force ? 'lead.phone.add.forced' : 'lead.phone.add',
      entityType: 'form_submission',
      entityId: id,
      requestId: newRequestId(),
      source: 'admin-ui',
    })
    revalidatePath('/admin/leads')
    return { ok: true, message: linked ? 'Đã lưu số.' : 'Đã lưu số, nhưng chưa nối được vào hồ sơ khách.' }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' }
  }
}
