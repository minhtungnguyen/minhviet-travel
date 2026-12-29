import 'server-only'
import { SITE_URL } from '@/constants/seo'
import { articlePath } from '@/constants/content'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'
import { newRequestId } from '@/shared/http/request-id'
import type { ActorContext } from '@/shared/auth/guards'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import type { ContentService } from '@/modules/content/application/content.service'
import { SupabaseContentRepository } from '@/modules/content/infrastructure/content.repository'
import type { ContentArticle } from '@/modules/content/domain/types'
import type { ArticleBlock } from '@/modules/content/schemas/content.schema'
import { revalidateNews } from '@/lib/content/revalidate-news'
import { hasBlockingCheck } from '@/lib/ai-marketing/draft'
import { escapeTelegramHtml } from '@/lib/telegram'
import { callTelegram, sendHtml, telegramBotToken } from '@/lib/ai-marketing/telegram/bot'
import { handleDailyPress, remindArticlePosts, sendArticlePosts } from '@/lib/share-kit/daily-telegram'
import { vnDay } from '@/lib/share-kit/daily-post'
import { actorOfTelegram, approver, approverChats, saveLink } from '@/lib/ai-marketing/telegram/links'
import { ACTION_TTL_MS, callbackData, cardKeyboard, draftMessages, editPrompt, jobIdOfPrompt, nextEightAm, parseCallback, quietHours, readStartCode, versionOf, type CardAction } from '@/lib/ai-marketing/telegram/card'
import { admin, contentService, loadJob } from '@/lib/ai-marketing/telegram/job-store'
import { handlePhoto, handlePhotoButton } from '@/lib/ai-marketing/telegram/photo'
import { isPhotoPrompt, parsePhotoCallback, readSentPhoto, type PhotoMessage } from '@/lib/ai-marketing/telegram/photo-card'
import { BAN_TIN, coverPhotoOfPath } from '@/lib/brand-cover/cover'

// ---------------------------------------------------------------------------
// Sending

export async function sendDraft(jobId: string, chats?: number[]): Promise<number> {
  if (!telegramBotToken()) return 0
  const to = chats ?? (await approverChats())
  if (!to.length) return 0
  const job = await loadJob(jobId)
  if (!job?.article_id) return 0
  const article = await new SupabaseContentRepository(getAdminSupabaseClient()).findArticleById(job.article_id)
  if (!article) return 0
  const { data: cites } = await admin().from('ai_marketing_citations').select('title, url').eq('job_id', jobId)
  const checks = job.checks ?? []
  const topic = (Array.isArray(job.topic) ? job.topic[0] : job.topic)?.title ?? 'Tin tức'
  const version = versionOf(article)
  const { article: parts, decision } = draftMessages({ title: article.title, excerpt: article.excerpt, body: article.body as ArticleBlock[], topic, checks, sources: ((cites ?? []) as { title: string | null; url: string }[]).map((c) => ({ title: c.title ?? c.url, url: c.url })) })
  const defaultCover = !article.featuredMediaId && (!article.coverImagePath || coverPhotoOfPath(article.coverImagePath) === BAN_TIN)
  const question = defaultCover ? `${decision}\n\n🖼 Bài đang dùng ảnh mặc định. Có ảnh hợp hơn thì trả lời tin này bằng ảnh đó.` : decision
  const silent = { disable_notification: quietHours() }
  let sent = 0
  for (const chat of to) {
    try {
      if (article.coverImagePath) {
        // The picture is a nicety: the draft still goes out when Telegram cannot fetch it.
        await callTelegram('sendPhoto', { chat_id: chat, photo: `${SITE_URL}${article.coverImagePath}?v=${version}`, caption: `Ảnh bìa: ${article.title}`, ...silent }).catch(() => undefined)
      }
      for (const part of parts) await sendHtml(chat, part, silent)
      await sendHtml(chat, question, { reply_markup: cardKeyboard(jobId, version, `${SITE_URL}/admin/tin-tuc/${article.id}`, hasBlockingCheck(checks)), ...silent })
      sent++
    } catch (error) {
      console.error('[telegram-duyet-bai] send failed', { jobId, error: error instanceof Error ? error.message : 'unknown' })
    }
  }
  return sent
}

// ---------------------------------------------------------------------------
// Buttons

async function toApproved(service: ContentService, actor: ActorContext, article: ContentArticle, requestId: string) {
  let status = article.status
  if (status === 'DRAFT') {
    await service.submitForReview(actor, article.id, requestId)
    status = 'IN_REVIEW'
  }
  if (status === 'IN_REVIEW') await service.approve(actor, article.id, requestId)
}

/** The database lets only a signed-in approver approve Share Kit posts, so they are queued for that one click. */
async function moveSharePosts(jobId: string, from: string[], to: 'pending' | 'draft' | 'archived'): Promise<number> {
  const { data, error } = await admin().from('share_kit_posts').update({ status: to }).eq('ai_job_id', jobId).in('status', from).select('id')
  if (error) console.error('[telegram-duyet-bai] share posts', error.message)
  return data?.length ?? 0
}

const when = (d: Date) => d.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' })

type Outcome = { text: string; closeCard: boolean; undo?: boolean; resend?: boolean; sharePosts?: boolean; askEdit?: string }
const stay = (text: string): Outcome => ({ text, closeCard: false })

async function act(actor: ActorContext, action: CardAction, jobId: string, version: string): Promise<Outcome> {
  const job = await loadJob(jobId)
  if (!job?.article_id) return { text: 'Bài này không còn nữa.', closeCard: true }
  if (!job.finished_at || Date.now() - Date.parse(job.finished_at) > ACTION_TTL_MS) return { text: 'Nút đã hết hạn sau 7 ngày. Mở bài trên web để xử lý.', closeCard: true }
  const service = contentService()
  const article = await service.getArticle(actor, job.article_id)
  const requestId = newRequestId()
  const title = `<b>${escapeTelegramHtml(article.title)}</b>`

  if (action === 'undo') {
    if (article.status !== 'PUBLISHED') return { text: `${title}\nBài hiện không ở trạng thái đã đăng.`, closeCard: true }
    await service.unpublish(actor, article.id, requestId)
    const pulled = await moveSharePosts(jobId, ['pending'], 'draft')
    revalidateNews(article.slug)
    return { text: `↩️ Đã gỡ khỏi web, bài về Nháp:\n${title}${pulled ? '\nBài mạng xã hội của bài này thì khoan đăng, vì link chưa mở được.' : ''}`, closeCard: true }
  }

  if (article.status === 'PUBLISHED' || article.status === 'SCHEDULED') return { text: `${title}\nBài đã được đăng hoặc hẹn đăng trước đó.`, closeCard: true }
  if (article.status === 'ARCHIVED') return { text: `${title}\nBài đã được bỏ trước đó.`, closeCard: true }

  if (action === 'edit') return { text: '', closeCard: false, askEdit: editPrompt(article.title, jobId) }

  if (action === 'drop') {
    await service.archive(actor, article.id, requestId)
    await moveSharePosts(jobId, ['draft', 'pending'], 'archived')
    return { text: `🗑 Đã bỏ, bài chuyển vào Lưu trữ:\n${title}`, closeCard: true }
  }

  // publish / schedule
  if (hasBlockingCheck(job.checks ?? [])) return { text: `🔴 ${title}\nBài có lỗi đỏ nên không đăng được từ Telegram. Sửa và đăng trên web.`, closeCard: false }
  if (versionOf(article) !== version) return { text: 'Bài đã được sửa sau khi gửi tin này. Em gửi lại bản mới bên dưới để duyệt.', closeCard: true, resend: true }
  const at = action === 'schedule' ? nextEightAm() : new Date()
  await toApproved(service, actor, article, requestId)
  await service.publish(actor, article.id, { publishedAt: at.toISOString() }, requestId)
  const shared = await moveSharePosts(jobId, ['draft'], 'pending')
  revalidateNews(article.slug)
  if (action === 'publish') return { text: `✅ Đã đăng:\n${title}\n${SITE_URL}${articlePath(article.slug)}`, closeCard: true, undo: true, sharePosts: shared > 0 }
  // The article is live from 08:00, so its posts (their link must open) come with that day's 08:00 message.
  const reminded = shared > 0 && (await remindArticlePosts(jobId, vnDay(at)).then(() => true, (e) => (console.error('[telegram-duyet-bai] remind', e instanceof Error ? e.message : 'unknown'), false)))
  const share = !shared ? '' : reminded ? `\nBài mạng xã hội sẽ vào đây ở tin nhắc 08:00 sau khi bài lên web. Cần sớm hơn: ${SITE_URL}/admin/chia-se` : `\n${shared} bài mạng xã hội đang chờ: ${SITE_URL}/admin/chia-se`
  return { text: `🕗 Đã hẹn đăng lúc ${when(at)}:\n${title}${share}`, closeCard: true, undo: true }
}

// ---------------------------------------------------------------------------
// Updates from Telegram

/** A message of the bot that the person replied to. */
type BotMessage = { text?: string; caption?: string; from?: { is_bot?: boolean }; reply_markup?: { inline_keyboard?: { callback_data?: string }[][] } }

export type TelegramUpdate = {
  message?: Partial<PhotoMessage> & { text?: string; from?: { id: number; is_bot?: boolean }; chat: { id: number; type: string }; reply_to_message?: BotMessage }
  callback_query?: { id: string; data?: string; from: { id: number }; message?: { message_id: number; chat: { id: number; type: string }; reply_to_message?: PhotoMessage } }
}

export async function handleUpdate(update: TelegramUpdate): Promise<void> {
  if (update.callback_query) return handleButton(update.callback_query)
  const m = update.message
  // Only a private chat with the bot counts; the staff groups are never read.
  if (!m?.from || m.from.is_bot || m.chat.type !== 'private') return
  const sent = m.message_id ? readSentPhoto(m as PhotoMessage) : null
  if (sent) {
    const actor = await actorOfTelegram(m.from.id)
    if (actor) await handlePhoto(m.chat.id, m as PhotoMessage, sent, m.reply_to_message?.from?.is_bot ? draftOfReply(m.reply_to_message) : null)
    return
  }
  if (!m.text) return

  const start = /^\/start(?:\s+(\S+))?$/.exec(m.text.trim())
  if (start) {
    const token = telegramBotToken()
    const userId = start[1] && token ? readStartCode(token, start[1]) : null
    if (!userId || !(await approver(userId))) {
      await sendHtml(m.chat.id, 'Chào bạn. Để duyệt bài tại đây, hãy vào Admin → AI Hub → Trợ lý truyền thông và bấm "Kết nối Telegram của tôi". Liên kết có hiệu lực 15 phút.')
      return
    }
    await saveLink(userId, m.from.id)
    await recordAuditLog({ actorUserId: userId, action: 'telegram.approver.linked', entityType: 'user_profile', entityId: userId, requestId: newRequestId(), source: 'system' })
    await sendHtml(m.chat.id, '✅ Đã kết nối. Từ giờ bài nháp AI soạn xong sẽ được gửi vào đây để anh/chị duyệt.')
    return
  }

  if (m.reply_to_message?.from?.is_bot && isPhotoPrompt(m.reply_to_message.text ?? '')) {
    if (await actorOfTelegram(m.from.id)) await sendHtml(m.chat.id, 'Em đang chờ một ảnh cho bài này. Anh/chị trả lời tin trên bằng ảnh nhé.')
    return
  }
  const jobId = m.reply_to_message?.from?.is_bot ? jobIdOfPrompt(m.reply_to_message.text ?? '') : null
  if (!jobId) return
  const actor = await actorOfTelegram(m.from.id)
  const job = actor ? await loadJob(jobId) : null
  if (!actor || !job?.article_id) return
  await contentService().getArticle(actor, job.article_id) // website access check
  const note = m.text.replace(/\s+/g, ' ').trim().slice(0, 500)
  const { error } = await admin().from('ai_marketing_jobs').update({ result: { ...(job.result ?? {}), editNote: note } }).eq('id', jobId)
  if (error) throw new Error(error.message)
  await recordAuditLog({ actorUserId: actor.userId, organizationId: actor.organizationId, websiteId: job.website_id, action: 'ai_marketing.draft.edit_requested', entityType: 'content_article', entityId: job.article_id, requestId: newRequestId(), source: 'system', reason: note })
  await sendHtml(m.chat.id, `Đã lưu ghi chú. Bài vẫn là Nháp, biên tập viên thấy ghi chú ở trang Trợ lý truyền thông.\n${SITE_URL}/admin/tin-tuc/${job.article_id}`)
}

/** The draft a bot message belongs to (from its buttons or "Mã bài"), and its words for messages that have neither. */
function draftOfReply(reply: BotMessage): { jobId: string | null; text: string } {
  const text = reply.text ?? reply.caption ?? ''
  const data = (reply.reply_markup?.inline_keyboard ?? []).flat().flatMap((b) => b.callback_data ?? [])
  const fromButton = data.map((d) => (parseCallback(d) ?? parsePhotoCallback(d))?.jobId).find(Boolean)
  return { jobId: fromButton ?? jobIdOfPrompt(text), text }
}

async function handleButton(q: NonNullable<TelegramUpdate['callback_query']>) {
  if (await handleDailyPress(q)) return
  const answer = (text?: string) => callTelegram('answerCallbackQuery', { callback_query_id: q.id, ...(text ? { text, show_alert: true } : {}) }).catch(() => undefined)
  const parsed = parseCallback(q.data ?? '')
  const chat = q.message?.chat
  const photo = parsed ? null : parsePhotoCallback(q.data ?? '')
  if (!(parsed || photo) || !chat || !q.message) return void (await answer())
  const actor = chat.type === 'private' ? await actorOfTelegram(q.from.id) : null
  if (!actor) return void (await answer('Tài khoản Telegram này không có quyền duyệt bài.'))
  await answer()
  if (photo) return handlePhotoButton(actor, chat.id, q.message.message_id, photo, q.message.reply_to_message ?? null)
  if (!parsed) return
  let out: Outcome
  try {
    out = await act(actor, parsed.action, parsed.jobId, parsed.version)
  } catch (error) {
    console.error('[telegram-duyet-bai] action failed', { action: parsed.action, jobId: parsed.jobId, error: error instanceof Error ? error.message : 'unknown' })
    out = stay('Chưa làm được thao tác này. Mở bài trên web để kiểm tra trạng thái rồi thử lại.')
  }
  if (out.askEdit) return void (await callTelegram('sendMessage', { chat_id: chat.id, text: out.askEdit, reply_markup: { force_reply: true, input_field_placeholder: 'Ví dụ: rút ngắn phần mở đầu' } }))
  if (out.closeCard) await callTelegram('editMessageReplyMarkup', { chat_id: chat.id, message_id: q.message.message_id, reply_markup: { inline_keyboard: [] } }).catch(() => undefined)
  await sendHtml(chat.id, out.text, out.undo ? { reply_markup: { inline_keyboard: [[{ text: '↩️ Gỡ bài', callback_data: callbackData('undo', parsed.jobId, parsed.version) }]] } } : {})
  if (out.resend) await sendDraft(parsed.jobId, [chat.id])
  if (out.sharePosts) {
    // The article is already on the web, so a failure here only costs a trip to Admin.
    const posts = await sendArticlePosts(chat.id, parsed.jobId).catch((error) => (console.error('[telegram-duyet-bai] share posts', error instanceof Error ? error.message : 'unknown'), null))
    if (!posts || posts.left) await sendHtml(chat.id, `${posts ? `Còn ${posts.left} bài mạng xã hội` : 'Chưa gửi được bài mạng xã hội vào đây, bài'} nằm trong Admin: ${SITE_URL}/admin/chia-se`)
  }
}
