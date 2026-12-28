import 'server-only'
import { createHash } from 'node:crypto'
import { SITE_URL } from '@/constants/seo'
import { newRequestId } from '@/shared/http/request-id'
import type { ActorContext } from '@/shared/auth/guards'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import type { ContentArticle } from '@/modules/content/domain/types'
import { MediaService } from '@/modules/media/application/media.service'
import { SupabaseMediaRepository } from '@/modules/media/infrastructure/media.repository'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'
import { hasBlockingCheck } from '@/lib/ai-marketing/draft'
import { escapeTelegramHtml } from '@/lib/telegram'
import { BAN_TIN, coverPhotoOfPath, sentCoverPath, sentPhotoPath } from '@/lib/brand-cover/cover'
import { lightPhoto, storeLibraryPhoto } from '@/lib/media/server-photo'
import { callTelegram, downloadTelegramFile, sendHtml } from '@/lib/ai-marketing/telegram/bot'
import { ACTION_TTL_MS, callbackData, versionOf, type Keyboard } from '@/lib/ai-marketing/telegram/card'
import { admin, contentService, loadJob, type JobRow } from '@/lib/ai-marketing/telegram/job-store'
import {
  MIN_LONG_SIDE,
  PHOTO_OWNERS,
  creditOfCaption,
  draftKeyboard,
  draftOfText,
  isPhotoOwner,
  ownerKeyboard,
  photoCallback,
  photoPrompt,
  photoWarning,
  readSentPhoto,
  type DraftChoice,
  type PhotoAction,
  type PhotoMessage,
  type PhotoOwner,
  type SentPhoto,
} from '@/lib/ai-marketing/telegram/photo-card'

/**
 * Gửi ảnh cho bài qua Telegram (owner 29/12/2026): the approver sends one
 * photo in the private chat with the bot, says whose it is, and it becomes
 * the cover of that draft. Only drafts: a published article is changed in
 * Admin. The caller has checked that the person is a linked approver.
 */

const OPEN = ['DRAFT', 'IN_REVIEW', 'APPROVED']
const UNPOSTED = ['draft', 'pending', 'approved']

/** Kept in the job's result, for "Về ảnh cũ". */
type PhotoChange = {
  key: string
  owner: PhotoOwner
  previous: { coverImagePath: string | null; featuredMediaId: string | null; cover: unknown; shareImages: Record<string, string | null> }
}

const bold = (title: string) => `<b>${escapeTelegramHtml(title)}</b>`
const onDefaultCover = (a: { coverImagePath: string | null; featuredMediaId: string | null }) => !a.featuredMediaId && (!a.coverImagePath || coverPhotoOfPath(a.coverImagePath) === BAN_TIN)

/** Recent AI drafts that can still take a photo, newest first. */
async function openDrafts(): Promise<DraftChoice[]> {
  const { data, error } = await admin()
    .from('ai_marketing_jobs')
    .select('id, article:content_articles(title, status, deleted_at, cover_image_path, featured_media_id)')
    .in('status', ['ready', 'done'])
    .not('article_id', 'is', null)
    .gte('finished_at', new Date(Date.now() - ACTION_TTL_MS).toISOString())
    .order('finished_at', { ascending: false })
    .limit(40)
  if (error) throw new Error(error.message)
  type Article = { title: string; status: string; deleted_at: string | null; cover_image_path: string | null; featured_media_id: string | null }
  return ((data ?? []) as unknown as { id: string; article: Article | Article[] | null }[]).flatMap((job) => {
    const a = Array.isArray(job.article) ? job.article[0] : job.article
    if (!a || a.deleted_at || !OPEN.includes(a.status)) return []
    return [{ jobId: job.id, title: a.title, hasPhoto: !onDefaultCover({ coverImagePath: a.cover_image_path, featuredMediaId: a.featured_media_id }) }]
  })
}

type Target = { job: JobRow & { article_id: string }; article: ContentArticle }

/** The draft behind a button, or the reason it cannot take a photo any more. */
async function target(actor: ActorContext, jobId: string): Promise<Target | { problem: string }> {
  const job = await loadJob(jobId)
  if (!job?.article_id) return { problem: 'Bài này không còn nữa.' }
  const article = await contentService().getArticle(actor, job.article_id) // website access check
  const editUrl = `${SITE_URL}/admin/tin-tuc/${article.id}`
  if (article.status === 'ARCHIVED') return { problem: `${bold(article.title)}\nBài đã được bỏ trước đó.` }
  if (!OPEN.includes(article.status)) return { problem: `${bold(article.title)}\nBài đã đăng hoặc đã hẹn đăng, nên đổi ảnh trên web:\n${editUrl}` }
  if (!job.finished_at || Date.now() - Date.parse(job.finished_at) > ACTION_TTL_MS) return { problem: `${bold(article.title)}\nBài đã quá 7 ngày, đổi ảnh trên web:\n${editUrl}` }
  return { job: job as Target['job'], article }
}

// ---------------------------------------------------------------------------
// A photo arrives

/** An album arrives as one message per photo; only the first one is answered. */
const albums = new Set<string>()
function firstOfAlbum(id: string): boolean {
  if (albums.has(id)) return false
  albums.add(id)
  if (albums.size > 200) albums.delete(albums.values().next().value as string)
  return true
}

const ownerQuestion = (title: string, sent: SentPhoto, album: boolean) =>
  [`Ảnh này cho bài: ${bold(title)}`, photoWarning(sent.width, sent.height) ? `🟡 ${photoWarning(sent.width, sent.height)}` : null, album ? 'Mỗi bài một ảnh bìa, nên em lấy ảnh đầu tiên.' : null, '', '<b>Ảnh của ai?</b>'].filter((l) => l !== null).join('\n')

export async function handlePhoto(chatId: number, message: PhotoMessage, sent: SentPhoto | { problem: string }, reply: { jobId: string | null; text: string } | null): Promise<void> {
  const album = Boolean(message.media_group_id)
  if (message.media_group_id && !firstOfAlbum(message.media_group_id)) return
  // Every question replies to the photo, so the button press brings the photo back.
  const ask = (text: string, keyboard?: Keyboard) => sendHtml(chatId, text, { reply_parameters: { message_id: message.message_id }, ...(keyboard ? { reply_markup: keyboard } : {}) })
  if ('problem' in sent) return void (await ask(sent.problem))

  const drafts = await openDrafts()
  const jobId = reply?.jobId ?? (reply && draftOfText(reply.text, drafts)) ?? (drafts.length === 1 ? drafts[0].jobId : null)
  const draft = drafts.find((d) => d.jobId === jobId)
  if (draft) return void (await ask(ownerQuestion(draft.title, sent, album), ownerKeyboard(draft.jobId)))
  if (jobId) return void (await ask('Bài này đã đăng, đã bỏ hoặc quá 7 ngày, nên đổi ảnh trên web giúp em.'))
  if (!drafts.length) return void (await ask('Hiện không có bài nháp AI nào đang chờ ảnh.'))
  await ask('Ảnh này cho bài nào? (🖼 là bài đang dùng ảnh mặc định)', draftKeyboard(drafts))
}

// ---------------------------------------------------------------------------
// Buttons

export async function handlePhotoButton(actor: ActorContext, chatId: number, messageId: number, press: { action: PhotoAction; jobId: string; key: string | null }, original: PhotoMessage | null): Promise<void> {
  const { action, jobId } = press
  const edit = (text: string, keyboard: Keyboard = { inline_keyboard: [] }) =>
    callTelegram('editMessageText', { chat_id: chatId, message_id: messageId, text, parse_mode: 'HTML', reply_markup: keyboard, link_preview_options: { is_disabled: true } })
  const closeButtons = () => callTelegram('editMessageReplyMarkup', { chat_id: chatId, message_id: messageId, reply_markup: { inline_keyboard: [] } }).catch(() => undefined)
  try {
    if (action === 'cancel') return void (await edit('Đã bỏ qua ảnh này, bài giữ ảnh cũ.'))
    const found = await target(actor, jobId)

    if (action === 'ask') {
      if ('problem' in found) return void (await sendHtml(chatId, found.problem))
      return void (await callTelegram('sendMessage', { chat_id: chatId, text: photoPrompt(found.article.title, jobId), reply_markup: { force_reply: true, input_field_placeholder: 'Bấm kẹp giấy để chọn ảnh' } }))
    }

    if (action === 'restore') {
      await closeButtons()
      if ('problem' in found) return void (await sendHtml(chatId, found.problem))
      return await restorePhoto(actor, chatId, found, press.key)
    }

    // The remaining buttons sit under a question that replies to the photo.
    if ('problem' in found) return void (await edit(found.problem))
    const sent = original ? readSentPhoto(original) : null
    if (!sent || 'problem' in sent) return void (await edit('Em không còn thấy ảnh gốc. Anh/chị gửi lại ảnh giúp em.'))
    if (action === 'pick') return void (await edit(ownerQuestion(found.article.title, sent, Boolean(original?.media_group_id)), ownerKeyboard(jobId)))
    if (isPhotoOwner(action)) {
      await edit(`Đang gắn ảnh cho bài: ${bold(found.article.title)}`)
      const problem = await attachPhoto(actor, chatId, found, action, sent.fileId, creditOfCaption(original?.caption))
      await edit(problem ?? `Ảnh cho bài: ${bold(found.article.title)}\nẢnh của: ${PHOTO_OWNERS[action].label}`).catch(() => undefined)
    }
  } catch (error) {
    console.error('[telegram-anh-bai] failed', { action, jobId, error: error instanceof Error ? error.message : 'unknown' })
    await sendHtml(chatId, 'Chưa làm được với ảnh này. Anh/chị gửi lại ảnh, hoặc đổi ảnh trên web giúp em.')
  }
}

/** The new cover with its buttons, in one message (words only when Telegram cannot fetch the picture). */
async function showCover(chatId: number, found: Target, article: ContentArticle, lines: string[], undoKey: string | null) {
  const version = versionOf(article)
  const blocked = hasBlockingCheck(found.job.checks ?? [])
  const keyboard: Keyboard = {
    inline_keyboard: [
      ...(blocked ? [] : [[{ text: '✅ Đăng ngay', callback_data: callbackData('publish', found.job.id, version) }, { text: '🕗 Hẹn 08:00', callback_data: callbackData('schedule', found.job.id, version) }]]),
      [undoKey ? { text: '↩️ Về ảnh cũ', callback_data: photoCallback('restore', found.job.id, undoKey) } : { text: '🖼 Thêm ảnh', callback_data: photoCallback('ask', found.job.id) }],
    ],
  }
  const text = [...lines, ...(blocked ? ['🔴 Bài có lỗi đỏ, phải sửa trên web trước khi đăng.'] : [])].join('\n')
  if (article.coverImagePath) {
    try {
      await callTelegram('sendPhoto', { chat_id: chatId, photo: `${SITE_URL}${article.coverImagePath}?v=${version}`, caption: text, parse_mode: 'HTML', reply_markup: keyboard })
      return
    } catch {
      // Falls through to the words.
    }
  }
  await sendHtml(chatId, text, { reply_markup: keyboard })
}

// ---------------------------------------------------------------------------
// Attach and put back

async function saveToLibrary(actor: ActorContext, article: ContentArticle, key: string, photo: NonNullable<Awaited<ReturnType<typeof lightPhoto>>>, owner: PhotoOwner, credit: string | null, requestId: string) {
  const client = getAdminSupabaseClient()
  const library = new MediaService(new SupabaseMediaRepository(client), client, (input) => recordAuditLog({ ...input, source: 'system' }))
  const storagePath = sentPhotoPath(article.id, key)
  const rights = { source: PHOTO_OWNERS[owner].label, licenseStatus: PHOTO_OWNERS[owner].license }
  const { data, error } = await admin().from('media_assets').select('id').eq('storage_path', storagePath).maybeSingle()
  if (error) throw new Error(error.message)
  if (data) {
    // The same photo sent again: take it out of the trash if needed, keep the newest answer to "whose".
    const id = (data as { id: string }).id
    await library.restoreAsset(actor, id, requestId)
    await library.updateAsset(actor, id, { ...rights, credit }, requestId)
    return
  }
  await storeLibraryPhoto(storagePath, photo)
  await library.createAsset(
    actor,
    { originalFilename: `telegram-${article.slug}.webp`.slice(0, 300), storagePath, visibility: 'PUBLIC', mimeType: photo.type, fileSizeBytes: photo.size, width: photo.width, height: photo.height, ...rights, ...(credit ? { credit } : {}) },
    requestId,
  )
}

async function saveResult(jobId: string, result: Record<string, unknown>) {
  const { error } = await admin().from('ai_marketing_jobs').update({ result }).eq('id', jobId)
  if (error) throw new Error(error.message)
}

/** Returns a text when the photo could not be used. */
async function attachPhoto(actor: ActorContext, chatId: number, found: Target, owner: PhotoOwner, fileId: string, caption: string | null): Promise<string | null> {
  const { job, article } = found
  const photo = await lightPhoto(await downloadTelegramFile(fileId))
  if (!photo) return 'Em không đọc được ảnh này. Anh/chị gửi lại ảnh khác giúp em.'
  if (Math.max(photo.width, photo.height) < MIN_LONG_SIDE) return `Ảnh quá nhỏ (${photo.width}×${photo.height}), lên bìa sẽ mờ. Anh/chị gửi ảnh lớn hơn giúp em.`

  const requestId = newRequestId()
  const key = createHash('sha1').update(photo.data).digest('hex').slice(0, 10)
  const coverImagePath = sentCoverPath(article.id, key)
  const credit = owner === 'own' ? null : caption
  await saveToLibrary(actor, article, key, photo, owner, credit, requestId)

  let shared = 0
  const already = article.coverImagePath === coverImagePath && !article.featuredMediaId
  if (!already) {
    const { data: posts, error } = await admin().from('share_kit_posts').select('id, image_url').eq('ai_job_id', job.id).in('status', UNPOSTED)
    if (error) throw new Error(error.message)
    const rows = (posts ?? []) as { id: string; image_url: string | null }[]
    const result = job.result ?? {}
    const change: PhotoChange = {
      key,
      owner,
      previous: { coverImagePath: article.coverImagePath, featuredMediaId: article.featuredMediaId, cover: result.cover ?? null, shareImages: Object.fromEntries(rows.map((r) => [r.id, r.image_url])) },
    }
    // Written first: "Về ảnh cũ" must always know what to go back to.
    await saveResult(job.id, { ...result, photo: change, cover: { note: `Ảnh gửi qua Telegram (${PHOTO_OWNERS[owner].label})`, place: null, photoPlace: null, path: coverImagePath } })
    await contentService().updateArticle(actor, article.id, { coverImagePath, featuredMediaId: null, expectedUpdatedAt: article.updatedAt }, requestId)
    shared = await setShareImages(Object.fromEntries(rows.map((r) => [r.id, coverImagePath])))
  }

  const updated = await contentService().getArticle(actor, article.id)
  const lines = [
    `🖼 ${already ? 'Ảnh này đang là ảnh bìa của bài' : 'Đã gắn ảnh bìa'}:`,
    bold(article.title),
    ...(shared ? [`${shared} bài mạng xã hội chưa đăng cũng đổi sang ảnh này.`] : []),
    ...(owner === 'web' ? ['⚠️ Ảnh lấy trên mạng: em chỉ dùng cho đúng bài này. Chủ ảnh có thể yêu cầu gỡ, nên ảnh mình chụp vẫn an toàn hơn.'] : []),
  ]
  const undoKey = !already || (job.result?.photo as PhotoChange | undefined)?.key === key ? key : null
  await showCover(chatId, found, updated, lines, undoKey)
  return null
}

async function setShareImages(images: Record<string, string | null>): Promise<number> {
  let changed = 0
  for (const [id, image_url] of Object.entries(images)) {
    // Posted ones are left alone; an approved one goes back to "chờ duyệt" (database rule).
    const { data, error } = await admin().from('share_kit_posts').update({ image_url }).eq('id', id).in('status', UNPOSTED).select('id')
    if (error) console.error('[telegram-anh-bai] share post', error.message)
    changed += data?.length ?? 0
  }
  return changed
}

async function restorePhoto(actor: ActorContext, chatId: number, found: Target, key: string | null): Promise<void> {
  const { job, article } = found
  const { photo: change, ...result } = (job.result ?? {}) as Record<string, unknown> & { photo?: PhotoChange }
  if (!change || change.key !== key || article.coverImagePath !== sentCoverPath(article.id, change.key)) return void (await sendHtml(chatId, `${bold(article.title)}\nẢnh bìa đã được đổi sau đó, nên em giữ nguyên ảnh hiện tại.`))
  const { coverImagePath, featuredMediaId, cover, shareImages } = change.previous
  await contentService().updateArticle(actor, article.id, { coverImagePath, featuredMediaId, expectedUpdatedAt: article.updatedAt }, newRequestId())
  await setShareImages(shareImages)
  await saveResult(job.id, { ...result, cover })
  await showCover(chatId, found, await contentService().getArticle(actor, article.id), ['↩️ Đã về ảnh cũ:', bold(article.title)], null)
}
