'use server'

import { revalidatePath } from 'next/cache'
import type { SupabaseClient } from '@supabase/supabase-js'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'
import { newRequestId } from '@/shared/http/request-id'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { cmsWebsiteId, getCmsPageContent } from '@/lib/cms/page-content'
import { todayInVietnam } from '@/lib/group-tours/derive'
import { upcomingHolidayWindows } from '@/lib/group-tours/holidays'
import { AiImportError } from '@/lib/ai-import/ai-error'
import { askClaudeJson, failedSpend } from '@/lib/ai-hub/ask-claude'
import { assertBudget, startRun, updateRun } from '@/lib/ai-hub/run-log'
import { trialTitle } from '@/lib/ai-hub/trial'
import { aiStoppedReason } from '@/lib/ai-hub/switches'
import type { ProductArea } from '@/lib/ai-marketing/config'
import { SALES_ASSISTANT_CMS_KEY, type SalesAssistantContent } from '@/lib/sales-assistant/assistant-content'
import { changedOptions, cityVocabulary, findProducts, placeVocabulary } from '@/lib/sales-assistant/catalog'
import { loadCatalog } from '@/lib/sales-assistant/catalog-source'
import { checkMessage } from '@/lib/sales-assistant/message'
import { CHANNELS, needSchema, type Channel, type Need, type ProductKind, type Suggestion } from '@/lib/sales-assistant/model'
import { maskCustomerText } from '@/lib/sales-assistant/privacy'
import { NEED_SYSTEM_PROMPT, needUserMessage, REPLY_SYSTEM_PROMPT, replyAnswerSchema, replyUserMessage, type ReplyAnswer } from '@/lib/sales-assistant/prompt'
import { buildSuggestion } from '@/lib/sales-assistant/suggest'
import { loadLeadForReply, loadSalesRequest, salesClient } from '@/app/admin/ai-hub/ban-hang/load'

/**
 * Trợ lý bán hàng. Two calls instead of one, so staff see at once what the AI
 * understood and each stays under the web server's 60 seconds. When Claude is
 * down the search still works: it is code, only the nice words are missing.
 * Nothing here sends anything to a customer.
 */

const PATH = '/admin/ai-hub/ban-hang'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const model = () => process.env.AI_SALES_MODEL?.trim() || 'claude-sonnet-5-5'
const admin = () => getAdminSupabaseClient() as unknown as SupabaseClient
const AREA: Record<ProductKind, ProductArea> = { group_tour: 'group_tour', hotel: 'hotel', cruise: 'cruise', combo: 'hotel' }

const areaOf = (need: Need, s: Suggestion): ProductArea => {
  if (need.flightOnly) return 'flight'
  const kind = s.options[0]?.kind ?? need.kinds[0]
  return kind ? AREA[kind] : 'general'
}

export type SalesResult<T = object> = ({ ok: true; notice?: string } & T) | { ok: false; message: string }
const no = (message: string) => ({ ok: false as const, message })
const fail = (error: unknown) => {
  if (!(error instanceof AiImportError)) console.error('[sales-assistant]', error)
  return no(error instanceof Error && error.message ? error.message : 'Có lỗi xảy ra.')
}

async function staff() {
  const actor = await resolveActor()
  if (!hasPermission(actor, 'sales_assistant.run')) throw new Error('Bạn không có quyền dùng Trợ lý bán hàng.')
  return actor
}
type Actor = Awaited<ReturnType<typeof staff>>

const audit = (actor: Actor, action: string, entityId: string, reason?: string) =>
  recordAuditLog({ actorUserId: actor.userId, organizationId: actor.organizationId, websiteId: cmsWebsiteId(), action, entityType: 'sales_assist_request', entityId, requestId: newRequestId(), source: 'admin-ui', reason })

const EMPTY_NEED: Need = needSchema.parse({})

/** Step 1: hide the customer's details, store the question, read what they want. */
export async function readNeedAction(input: { text: string; channel: Channel; minutesAgo: number; leadId: string | null }): Promise<SalesResult<{ id: string; need: Need; customerText: string }>> {
  try {
    const actor = await staff()
    if (!input.text.trim()) return no('Dán tin nhắn của khách vào ô trước đã.')
    if (input.text.length > 5000) return no('Tin quá dài (tối đa 5.000 ký tự). Chỉ dán phần khách hỏi.')
    const stopped = await aiStoppedReason('ai-sale')
    if (stopped) return no(stopped)
    await assertBudget('ai-sale')
    const lead = input.leadId && UUID.test(input.leadId) ? await loadLeadForReply(input.leadId) : null
    if (input.leadId && !lead) return no('Không tìm thấy khách này hoặc bạn không phụ trách.')
    const text = maskCustomerText(input.text, lead ? [lead.name] : [])
    const minutes = Number.isFinite(input.minutesAgo) ? Math.min(Math.max(input.minutesAgo, 0), 7 * 1440) : 0

    const runId = await startRun('ai-sale', { title: 'Câu hỏi mới của khách', createdBy: actor.userId })
    const { data, error } = await admin()
      .from('sales_assist_requests')
      .insert({
        website_id: cmsWebsiteId(),
        run_id: runId,
        lead_id: lead?.id ?? null,
        channel: CHANNELS.includes(input.channel) ? input.channel : 'other',
        customer_text: text,
        received_at: lead?.receivedAt || new Date(Date.now() - minutes * 60_000).toISOString(),
        created_by: actor.userId,
      })
      .select('id')
      .single()
    if (error || !data) throw new Error(error?.message ?? 'Không lưu được yêu cầu.')
    const id = (data as { id: string }).id
    await audit(actor, 'sales_assistant.request.created', id)

    const entries = await loadCatalog().catch(async (error: Error) => {
      await updateRun(runId, { state: 'failed', error: error.message })
      throw error
    })
    const today = todayInVietnam()
    let need = EMPTY_NEED
    let notice: string | undefined
    try {
      const { answer, spend } = await askClaudeJson('ai-sale', {
        model: model(),
        system: NEED_SYSTEM_PROMPT,
        user: needUserMessage({ text, today, places: placeVocabulary(entries), cities: cityVocabulary(entries), holidays: upcomingHolidayWindows(today) }),
        schema: needSchema,
        maxTokens: 2000,
      })
      need = { ...answer, summary: maskCustomerText(answer.summary) }
      await updateRun(runId, { spend, title: need.summary || undefined })
    } catch (error) {
      await updateRun(runId, { spend: failedSpend(error), error: error instanceof Error ? error.message : 'unknown' })
      notice = `AI chưa đọc được tin này (${error instanceof Error ? error.message : 'lỗi không rõ'}) Anh/chị điền tay bên dưới rồi bấm Tìm, phần tìm sản phẩm vẫn chạy.`
    }
    await admin().from('sales_assist_requests').update({ need }).eq('id', id)
    return { ok: true, id, need, customerText: text, notice }
  } catch (error) {
    return fail(error)
  }
}

/** Step 2: code finds the products, the AI ranks and explains them. Runs again when staff corrects the need. */
export async function suggestAction(id: string, needInput: unknown): Promise<SalesResult<{ need: Need; suggestion: Suggestion }>> {
  try {
    const actor = await staff()
    if (!UUID.test(id)) return no('Mã yêu cầu không hợp lệ.')
    const request = await loadSalesRequest(id, actor.userId)
    if (!request?.mine) return no('Không tìm thấy yêu cầu này.')
    if (request.sentAt) return no('Tin này đã gửi khách. Hãy tạo câu hỏi mới.')
    const stopped = await aiStoppedReason('ai-sale')
    if (stopped) return no(stopped)
    await assertBudget('ai-sale')
    const need = needSchema.parse(needInput ?? {})
    const [entries, content] = await Promise.all([loadCatalog(), getCmsPageContent(SALES_ASSISTANT_CMS_KEY) as unknown as Promise<SalesAssistantContent>])
    const today = todayInVietnam()
    const found = findProducts(entries, need, today)
    // Used only when the AI cannot answer. Products of another place are never put in the message by code.
    const byCode = found.nothingFits ? [] : found.candidates.slice(0, 3)
    let answer: ReplyAnswer = { opening: '', closing: need.questions[0] ?? '', picks: byCode.map((c) => ({ ref: c.ref, offerId: null, reason: 'Phần mềm xếp theo điểm đến, ngày đi và ngân sách, AI chưa xem.', pitch: '' })) }
    let notice: string | undefined
    const { writing } = content
    try {
      const result = await askClaudeJson('ai-sale', {
        model: model(),
        system: REPLY_SYSTEM_PROMPT,
        user: replyUserMessage({ text: request.customerText, need, ...found, styleNote: writing.styleNote, examples: writing.examples }),
        schema: replyAnswerSchema,
        maxTokens: 3000,
      })
      // Choosing nothing is an answer too. Only a list made up of invented products is not.
      if (!result.answer.picks.length || result.answer.picks.some((p) => found.candidates.some((c) => c.ref === p.ref))) answer = result.answer
      if (request.runId) await updateRun(request.runId, { spend: result.spend })
    } catch (error) {
      if (request.runId) await updateRun(request.runId, { spend: failedSpend(error), error: error instanceof Error ? error.message : 'unknown' })
      notice = `AI chưa viết được lời (${error instanceof Error ? error.message : 'lỗi không rõ'}) Sản phẩm và giá bên dưới vẫn đúng với web, anh/chị viết thêm lời chào.`
    }
    const suggestion = buildSuggestion(answer, found, need, { note: writing.closingNote, signature: writing.signature }, today)
    const { error } = await admin().from('sales_assist_requests').update({ need, suggestion }).eq('id', id)
    if (error) throw new Error(error.message)
    if (request.runId) await updateRun(request.runId, { state: 'waiting', title: need.summary || undefined, product: areaOf(need, suggestion) })
    revalidatePath(PATH)
    return { ok: true, need, suggestion, notice }
  } catch (error) {
    return fail(error)
  }
}

const SENT_CHANNELS = ['zalo', 'phone', 'facebook', 'email', 'other'] as const
const INTERACTION: Record<(typeof SENT_CHANNELS)[number], string> = { zalo: 'zalo', phone: 'call', facebook: 'note', email: 'email', other: 'note' }

/** 09:00 tomorrow in Việt Nam. */
const tomorrowNine = () => new Date(Date.parse(`${todayInVietnam()}T09:00:00+07:00`) + 86_400_000).toISOString()

/**
 * Staff says the message went out. The text is checked once more here, against
 * the live prices: the check in the browser is a help, this one is the rule.
 */
export async function markSentAction(input: { id: string; message: string; channel: string; chosen: { ref: string; offerId: string | null }[]; edited: boolean }): Promise<SalesResult> {
  try {
    const actor = await staff()
    if (!UUID.test(input.id)) return no('Mã yêu cầu không hợp lệ.')
    const channel = SENT_CHANNELS.find((c) => c === input.channel)
    if (!channel) return no('Chọn kênh đã gửi.')
    const message = input.message.trim()
    if (!message || message.length > 8000) return no('Tin gửi khách đang trống hoặc quá dài.')
    const request = await loadSalesRequest(input.id, actor.userId)
    if (!request?.mine || !request.suggestion || !request.need) return no('Không tìm thấy yêu cầu này.')
    if (request.sentAt) return no('Tin này đã được đánh dấu gửi rồi.')
    const options = request.suggestion.options.map((o) => {
      const chosen = input.chosen.find((c) => c.ref === o.ref)
      return chosen ? { ...o, selected: true, offerId: chosen.offerId } : { ...o, selected: false }
    })
    const selected = options.filter((o) => o.selected).map((o) => ({ ...o, offers: o.offers.filter((x) => x.id === o.offerId) }))
    const changed = changedOptions(selected, await loadCatalog(), request.need, todayInVietnam())
    if (changed.length) return no(`Giá hoặc lịch vừa đổi trên web: ${changed.join('; ')}. Bấm "Tìm lại" để lấy giá mới.`)
    const errors = checkMessage(message, options, request.need).filter((i) => i.level === 'error')
    if (errors.length) return no(errors[0].message)

    const db = await salesClient()
    const { data, error } = await db
      .from('sales_assist_requests')
      .update({ final_message: message, sent_at: new Date().toISOString(), sent_channel: channel, rating: input.edited ? 'edited' : 'good' })
      .eq('id', input.id)
      .is('sent_at', null)
      .select('id')
    if (error) throw new Error(error.message)
    if (!data?.length) return no('Tin này đã được đánh dấu gửi rồi.')
    if (request.runId) await updateRun(request.runId, { state: 'published' })
    await audit(actor, 'sales_assistant.sent', input.id, channel)
    const notice = request.leadId ? await followUpLead(db, actor, request.leadId, INTERACTION[channel], message) : 'Đã ghi nhận.'
    revalidatePath(PATH)
    return { ok: true, notice }
  } catch (error) {
    return fail(error)
  }
}

/** The lead's own file: what was sent, "đã liên hệ", and a reminder to ask back. Same RLS as the Leads page. */
async function followUpLead(db: SupabaseClient, actor: Actor, leadId: string, kind: string, message: string): Promise<string> {
  const { error } = await db.from('lead_interactions').insert({ submission_id: leadId, kind, body: message.slice(0, 4000), created_by: actor.userId })
  if (error) return 'Đã ghi nhận, nhưng chưa ghi được vào hồ sơ khách (có thể bạn không phụ trách khách này).'
  const { data } = await db.from('form_submissions').select('sales_stage, next_action').eq('id', leadId).maybeSingle()
  const lead = data as { sales_stage: string | null; next_action: string | null } | null
  const patch: Record<string, unknown> = { is_read: true, updated_at: new Date().toISOString() }
  if (!lead?.sales_stage || lead.sales_stage === 'new') patch.sales_stage = 'contacted'
  if (!lead?.next_action) Object.assign(patch, { next_action: 'Hỏi lại ý kiến khách về tour đã gửi', next_action_due_at: tomorrowNine() })
  await db.from('form_submissions').update(patch).eq('id', leadId)
  revalidatePath('/admin/leads')
  return patch.next_action ? 'Đã ghi vào hồ sơ khách và đặt nhắc hỏi lại lúc 9:00 sáng mai.' : 'Đã ghi vào hồ sơ khách.'
}

/**
 * "Bản nháp không dùng được": closes it, and tells us where the assistant is
 * weak. `trial`: our own test question, which says nothing about how useful
 * the assistant is, so the KPI table leaves it out.
 */
export async function dismissAction(id: string, trial = false): Promise<SalesResult> {
  try {
    const actor = await staff()
    if (!UUID.test(id)) return no('Mã yêu cầu không hợp lệ.')
    const db = await salesClient()
    const { data, error } = await db.from('sales_assist_requests').update({ rating: 'bad' }).eq('id', id).is('sent_at', null).select('run_id, need')
    if (error) throw new Error(error.message)
    if (!data?.length) return no('Không tìm thấy yêu cầu này.')
    const { run_id: runId, need } = data[0] as { run_id: string | null; need: Partial<Need> | null }
    if (runId) await updateRun(runId, { state: 'closed', ...(trial ? { title: trialTitle(need?.summary || 'Câu hỏi thử') } : {}) })
    await audit(actor, 'sales_assistant.dismissed', id, trial ? 'trial' : undefined)
    revalidatePath(PATH)
    return { ok: true, notice: trial ? 'Đã đánh dấu là câu thử, không tính vào KPI.' : 'Đã bỏ bản nháp này.' }
  } catch (error) {
    return fail(error)
  }
}
