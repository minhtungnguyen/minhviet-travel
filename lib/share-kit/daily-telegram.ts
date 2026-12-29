import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { SITE_URL } from '@/constants/seo'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'
import { newRequestId } from '@/shared/http/request-id'
import type { ActorContext } from '@/shared/auth/guards'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { cmsWebsiteId, getCmsPageContent } from '@/lib/cms/page-content'
import { DEFAULT_NEWS_MAX_AGE_DAYS, newsMaxAgeOf } from '@/lib/ai-marketing/config'
import { callTelegram, sendHtml, telegramBotToken } from '@/lib/ai-marketing/telegram/bot'
import { quietHours } from '@/lib/ai-marketing/telegram/card'
import { actorOfTelegram, approverChats } from '@/lib/ai-marketing/telegram/links'
import { escapeTelegramHtml, getOpsTelegramConfig, sendTelegramMessage } from '@/lib/telegram'
import { facebookPageConfig, FacebookPageError, postToFacebookPage } from '@/lib/share-kit/facebook-page'
import { isPostCode, postCodeLine, postWithCode } from '@/lib/share-kit/post-code'
import { getShareSource } from '@/lib/share-kit/sources'
import { resolveShareImageUrl } from '@/lib/share-kit/image-source'
import { CHANNEL_SPECS, isShareChannel, isShareContentType, isShareFormContentType, isShareStatus, type ShareChannel } from '@/lib/share-kit/share-kit'
import { SHARE_KIT_CMS_KEY, type ShareKitContent } from '@/lib/share-kit/share-kit-content'
import {
  addDays,
  articlePostsIntro,
  DAILY_CHANNELS,
  dailyIntro,
  dailyKeyboard,
  dailyMessage,
  lastWeek,
  parseDailyCallback,
  pickDaily,
  shareVersion,
  vnDay,
  weekReport,
  type DailyAction,
  type DailyPost,
} from '@/lib/share-kit/daily-post'

/**
 * Tin nhắc đăng bài 08:00: reads the Share Kit, sends one story to the
 * approver's private chat, and records the buttons. Nothing goes to a social
 * network by itself: a person posts by hand, or presses "Đăng lên Fanpage"
 * under a Facebook post (only when the Page is connected, facebook-page.ts).
 */

const admin = () => getAdminSupabaseClient() as unknown as SupabaseClient
const adminUrl = `${SITE_URL}/admin/chia-se`
const COLUMNS = 'id, content_type, content_ref, content_title, channel, caption, share_url, image_url, status, post_code, created_at, scheduled_at, offered_at, remind_on, ai_job_id'
const OPEN_STATUSES = ['draft', 'pending', 'approved']
const s = (v: unknown) => (typeof v === 'string' ? v : '')
const one = <T>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? (v[0] ?? null) : (v ?? null))
/** Column or function of migration 0077 not there yet. */
const missing = (error: { code?: string }) => ['42703', 'PGRST204', '42883', 'PGRST202'].includes(error.code ?? '')

function toPost(r: Record<string, unknown>): DailyPost | null {
  if (!isShareChannel(r.channel) || !isShareContentType(r.content_type) || !isShareStatus(r.status)) return null
  return {
    id: s(r.id),
    contentType: r.content_type,
    contentRef: s(r.content_ref),
    title: s(r.content_title),
    channel: r.channel,
    caption: s(r.caption),
    shareUrl: s(r.share_url),
    imageUrl: s(r.image_url),
    status: r.status,
    postCode: s(r.post_code),
    createdAt: s(r.created_at),
    scheduledAt: s(r.scheduled_at),
    offeredAt: s(r.offered_at),
    remindOn: s(r.remind_on),
    fromNews: Boolean(r.ai_job_id),
    newestSource: null,
    maxAgeDays: DEFAULT_NEWS_MAX_AGE_DAYS,
    live: false,
  }
}

/** Posts with the age of their news and whether their page is on the web; null before migration 0077. */
async function loadPosts(websiteId: string, now: Date): Promise<DailyPost[] | null> {
  const db = admin()
  const { data, error } = await db
    .from('share_kit_posts')
    .select(COLUMNS)
    .eq('website_id', websiteId)
    .in('status', [...OPEN_STATUSES, 'shared'])
    .gte('created_at', new Date(now.getTime() - 120 * 86_400_000).toISOString())
    .order('created_at', { ascending: false })
    .limit(1000)
  if (error) {
    if (missing(error)) return null
    throw new Error(error.message)
  }
  const rows = (data ?? []) as Record<string, unknown>[]
  const jobOf = new Map(rows.map((r) => [s(r.id), s(r.ai_job_id)]))
  const posts = rows.map(toPost).filter((p): p is DailyPost => p !== null)
  const open = posts.filter((p) => p.status !== 'shared')
  const slugs = [...new Set(open.filter((p) => p.contentType === 'article').map((p) => p.contentRef))]
  const jobs = [...new Set(open.map((p) => jobOf.get(p.id) ?? '').filter(Boolean))]

  const [articles, citations, topics] = await Promise.all([
    slugs.length ? db.from('content_articles').select('slug').eq('website_id', websiteId).eq('status', 'PUBLISHED').is('deleted_at', null).lte('published_at', now.toISOString()).in('slug', slugs) : null,
    jobs.length ? db.from('ai_marketing_citations').select('job_id, published_on').in('job_id', jobs).not('published_on', 'is', null) : null,
    // "*" so the page works with and without news_max_age_days (migration 0074).
    jobs.length ? db.from('ai_marketing_jobs').select('id, topic:ai_marketing_topics(*)').in('id', jobs) : null,
  ])
  for (const r of [articles, citations, topics]) if (r?.error) throw new Error(r.error.message)
  const onWeb = new Set(((articles?.data ?? []) as { slug: string }[]).map((a) => a.slug))
  const newest = new Map<string, string>()
  for (const c of (citations?.data ?? []) as { job_id: string; published_on: string }[]) if (c.published_on > (newest.get(c.job_id) ?? '')) newest.set(c.job_id, c.published_on)
  const window = new Map(((topics?.data ?? []) as unknown as { id: string; topic: unknown }[]).map((j) => [j.id, newsMaxAgeOf(one(j.topic as Record<string, unknown> | Record<string, unknown>[] | null)?.news_max_age_days)]))

  for (const p of open) {
    const job = jobOf.get(p.id) ?? ''
    p.newestSource = newest.get(job) ?? null
    // A topic may search only 3 days back; its article still has 10 days to be posted.
    p.maxAgeDays = Math.max(DEFAULT_NEWS_MAX_AGE_DAYS, window.get(job) ?? 0)
    if (p.contentType === 'article') p.live = onWeb.has(p.contentRef)
    else if (p.contentType === 'group_tour' || p.contentType === 'deal') p.live = Boolean(await getShareSource(p.contentType, p.contentRef).catch(() => null))
    // Hotels and cruises have no such check, so a person must have approved the post.
    else p.live = p.status === 'approved'
  }
  return posts
}

const shareContent = () => getCmsPageContent(SHARE_KIT_CMS_KEY) as unknown as Promise<ShareKitContent>

/** The words and link exactly as they should be posted. */
const readyPost = (post: DailyPost, content: ShareKitContent) => postWithCode(post, postCodeLine(content.codeLines, post.contentType, post.postCode))

const canFanpage = (channel: string, content: ShareKitContent) => channel === 'facebook' && content.fanpage.enabled && facebookPageConfig() !== null

async function sendPost(chat: number, post: DailyPost, content: ShareKitContent) {
  const version = shareVersion(post)
  const ready = readyPost(post, content)
  // The page's cover of today: a cover changed in Admin does not reach image_url,
  // and writing it there would send an approved post back to "Chờ duyệt".
  const page = isShareFormContentType(post.contentType) ? await getShareSource(post.contentType, post.contentRef).catch(() => null) : null
  const image = resolveShareImageUrl(page?.image?.src ?? '', SITE_URL) ?? resolveShareImageUrl(post.imageUrl, SITE_URL)
  const silent = { disable_notification: true }
  // The picture is sent whole: the cover carries text that a crop would cut. The words still go out when Telegram cannot fetch it.
  const photo = image ? await callTelegram('sendPhoto', { chat_id: chat, photo: image.href, ...silent }).then(() => true, () => false) : false
  await sendHtml(chat, dailyMessage({ ...post, imageUrl: photo && image ? image.href : '' }, ready), { reply_markup: dailyKeyboard(post.id, version, adminUrl, { fanpage: canFanpage(post.channel, content) }), ...silent })
}

/** Monday: what last week's posts brought. */
async function sendWeekReport(websiteId: string, chats: number[], now: Date) {
  const week = lastWeek(now)
  if (!week) return
  const db = admin()
  const [{ data: shared }, { data: coded }] = await Promise.all([
    db.from('share_kit_posts').select('channel').eq('website_id', websiteId).not('shared_at', 'is', null).gte('shared_at', week.from).lt('shared_at', week.to).limit(1000),
    db.from('share_kit_posts').select('post_code').eq('website_id', websiteId).eq('status', 'shared').not('post_code', 'is', null).order('shared_at', { ascending: false }).limit(300),
  ])
  const codes = ((coded ?? []) as { post_code: string }[]).map((r) => r.post_code).filter(isPostCode)
  const [leads, clicks] = codes.length
    ? await Promise.all([
        db.from('form_submissions').select('id', { count: 'exact', head: true }).eq('website_id', websiteId).neq('status', 'SPAM').is('duplicate_of', null).in('utm_content', codes).gte('submitted_at', week.from).lt('submitted_at', week.to),
        db.from('contact_click_events').select('id', { count: 'exact', head: true }).eq('website_id', websiteId).in('utm_content', codes).gte('created_at', week.from).lt('created_at', week.to),
      ])
    : [null, null]
  const channels = ((shared ?? []) as { channel: string }[]).map((r) => r.channel).filter(isShareChannel) as ShareChannel[]
  for (const chat of chats) await sendHtml(chat, weekReport(channels, leads?.count ?? 0, clicks?.count ?? 0), { disable_notification: true })
}

export type DailyRunResult = { sent: number; result: 'new' | 'again' | 'full' | 'empty' | 'sent_today' | 'off' | 'no_chat' | 'no_sql' }

export async function runDailyPost(now = new Date()): Promise<DailyRunResult> {
  const content = await shareContent()
  if (!content.daily.enabled) return { sent: 0, result: 'off' }
  const chats = telegramBotToken() ? await approverChats() : []
  if (!chats.length) return { sent: 0, result: 'no_chat' }
  const websiteId = cmsWebsiteId()
  const posts = await loadPosts(websiteId, now)
  if (!posts) return { sent: 0, result: 'no_sql' }
  const pick = pickDaily(posts, now, content.daily.maxOpen)
  if (pick.kind === 'sent_today') return { sent: 0, result: pick.kind }

  await sendWeekReport(websiteId, chats, now).catch((error) => console.error('[nhac-dang-bai] week report', error instanceof Error ? error.message : 'unknown'))
  if (pick.kind === 'empty') {
    for (const chat of chats) await sendHtml(chat, `Hôm nay không còn bài nào đủ mới để đăng. Duyệt thêm bài hoặc bổ sung nguồn tin tại ${SITE_URL}/admin/ai-hub/truyen-thong`, { disable_notification: true })
    return { sent: 0, result: 'empty' }
  }

  // Marked first, so a second run at the same minute finds the story taken.
  const claimed: DailyPost[] = []
  for (const p of pick.posts) {
    const claim = admin().from('share_kit_posts').update({ offered_at: now.toISOString(), remind_on: null }).eq('id', p.id).in('status', OPEN_STATUSES)
    const { data, error } = await (p.offeredAt ? claim.eq('offered_at', p.offeredAt) : claim.is('offered_at', null)).select('id')
    if (error) throw new Error(error.message)
    if (data?.length) claimed.push(p)
  }
  if (!claimed.length) return { sent: 0, result: 'sent_today' }
  let sent = 0
  for (const chat of chats) {
    try {
      await sendHtml(chat, dailyIntro({ ...pick, posts: claimed }), { disable_notification: quietHours(now) })
      for (const post of claimed) {
        await sendPost(chat, post, content)
        sent++
      }
    } catch (e) {
      console.error('[nhac-dang-bai] send failed', e instanceof Error ? e.message : 'unknown')
    }
  }
  if (sent === 0) {
    // Nobody saw it: the next run may pick it again.
    for (const p of claimed) await admin().from('share_kit_posts').update({ offered_at: p.offeredAt || null, remind_on: p.remindOn || null }).eq('id', p.id)
  }
  return { sent, result: pick.kind }
}

/**
 * The posts of an article that was just published from Telegram, sent at once
 * to the person who pressed. They count as today's story, so 08:00 does not
 * send another one the same day. `left` = posts that still need Admin
 * (TikTok scripts, a later planned day, or a message Telegram refused).
 */
export async function sendArticlePosts(chat: number, jobId: string, now = new Date()): Promise<{ sent: number; left: number }> {
  const db = admin()
  const { data, error } = await db.from('share_kit_posts').select(COLUMNS).eq('ai_job_id', jobId).eq('website_id', cmsWebsiteId()).in('status', OPEN_STATUSES)
  if (error) throw new Error(error.message)
  const open = ((data ?? []) as Record<string, unknown>[]).map(toPost).filter((p): p is DailyPost => p !== null)
  const ready = DAILY_CHANNELS.flatMap((c) => open.filter((p) => p.channel === c && !(p.scheduledAt && vnDay(p.scheduledAt) > vnDay(now))))
  if (!ready.length) return { sent: 0, left: open.length }
  const content = await shareContent()
  await sendHtml(chat, articlePostsIntro(ready), { disable_notification: true })
  let sent = 0
  for (const post of ready) {
    try {
      await sendPost(chat, post, content)
      sent++
      // Marked after sending: a post nobody saw stays available for 08:00.
      const { error: failed } = await db.from('share_kit_posts').update({ offered_at: now.toISOString(), remind_on: null }).eq('id', post.id).in('status', OPEN_STATUSES)
      if (failed) console.error('[bai-mang-xa-hoi] mark', failed.message)
    } catch (e) {
      console.error('[bai-mang-xa-hoi] send failed', e instanceof Error ? e.message : 'unknown')
    }
  }
  return { sent, left: open.length - sent }
}

/** "Hẹn 08:00": the posts come with the 08:00 message of the day the article goes live. */
export async function remindArticlePosts(jobId: string, day: string): Promise<void> {
  const { error } = await admin().from('share_kit_posts').update({ remind_on: day }).eq('ai_job_id', jobId).neq('channel', 'tiktok').in('status', OPEN_STATUSES)
  if (error) throw new Error(error.message)
}

// ---------------------------------------------------------------------------
// Buttons

type Press = { id: string; data?: string; from: { id: number }; message?: { message_id: number; chat: { id: number; type: string } } }

async function audit(actor: ActorContext, action: string, id: string, reason = 'Bấm nút trong Telegram') {
  await recordAuditLog({ actorUserId: actor.userId, organizationId: actor.organizationId, websiteId: cmsWebsiteId(), action, entityType: 'share_kit_post', entityId: id, requestId: newRequestId(), source: 'system', reason })
}

/** Posts being sent to the Page now: Telegram repeats a press when the answer is slow, and two people may press together. */
const sending = new Set<string>()

/** Puts the post on the Page, then records it. A failure at any point is safe to press again: the Page is asked first. */
async function publish(actor: ActorContext, post: DailyPost, name: string, version: string): Promise<{ text: string; close: boolean }> {
  const content = await shareContent()
  const config = facebookPageConfig()
  if (!config || !canFanpage(post.channel, content)) return { text: `${name}\nChưa đăng: nút đăng lên Fanpage đang tắt. Anh/chị đăng tay rồi bấm "Đã đăng".`, close: false }
  // The button may be days old: never post a link to a page that has left the web.
  const page = isShareFormContentType(post.contentType) ? await getShareSource(post.contentType, post.contentRef) : null
  if (isShareFormContentType(post.contentType) && !page) return { text: `${name}\nChưa đăng: trang của bài này không còn hiện trên web.`, close: false }
  if (sending.has(post.id)) return { text: `${name}\nBài đang được đăng, anh/chị chờ một chút.`, close: true }
  sending.add(post.id)
  try {
    const ready = readyPost(post, content)
    const cover = page?.image?.src ?? ''
    const done = await postToFacebookPage(config, { text: ready.caption, link: ready.shareUrl, imageSrc: resolveShareImageUrl(cover, SITE_URL) ? cover : post.imageUrl, postCode: post.postCode })
    const link = `<a href="${escapeTelegramHtml(done.url).replaceAll('"', '&quot;')}">Xem bài trên Facebook</a>`
    const said = [
      done.already ? `✅ Fanpage đã có bài này rồi, em không đăng lại:\n${name}` : `✅ Đã đăng lên Fanpage:\n${name}`,
      link,
      ...(done.withPhoto ? [] : ['🟡 Không tải được ảnh bìa nên bài chỉ kèm link. Anh/chị xem lại bài trên Facebook.']),
    ].join('\n')
    const db = admin()
    const { data: outcome, error } = await db.rpc('share_kit_mark_posted', { p_post: post.id, p_actor: actor.userId, p_version: version })
    if (error || (outcome !== 'ok' && outcome !== 'already')) {
      console.error('[dang-fanpage] posted but not recorded', { id: post.id, outcome, error: error?.message })
      return { text: `${said}\n🟡 Bài đã lên Facebook nhưng hệ thống chưa ghi nhận được. Anh/chị bấm "Đã đăng", không cần đăng lại.`, close: false }
    }
    const { error: noLink } = await db.from('share_kit_posts').update({ shared_post_url: done.url }).eq('id', post.id).eq('status', 'shared')
    if (noLink) console.error('[dang-fanpage] link not saved', { id: post.id, error: noLink.message })
    await audit(actor, 'share_kit.shared', post.id, done.already ? 'Fanpage đã có bài, chỉ ghi nhận' : 'Đăng lên Fanpage từ Telegram')
    return { text: said, close: true }
  } catch (e) {
    if (!(e instanceof FacebookPageError)) throw e
    console.error('[dang-fanpage] failed', { id: post.id, kind: e.kind, error: e.message })
    if (e.kind === 'key') {
      const ops = getOpsTelegramConfig()
      if (ops) await sendTelegramMessage(ops, '⚠️ <b>[FANPAGE - MẤT KẾT NỐI]</b>\nFacebook không nhận chìa khóa của Fanpage, nên nút "Đăng lên Fanpage" chưa dùng được. Chạy lại lệnh nối Fanpage trên máy chủ (docs/van-hanh/noi-fanpage.md). Trong lúc chờ, đăng tay như trước.').catch(() => undefined)
      return { text: `${name}\nChưa đăng: Facebook không nhận chìa khóa của Fanpage, cần nối lại. Lần này anh/chị đăng tay rồi bấm "Đã đăng".`, close: false }
    }
    if (e.kind === 'unclear') return { text: `${name}\nFacebook chưa trả lời, nên chưa biết bài đã lên hay chưa. Khoảng 2 phút nữa anh/chị bấm lại: nếu bài đã lên, em chỉ ghi nhận chứ không đăng thêm.`, close: false }
    return { text: `${name}\nFacebook từ chối bài này: ${escapeTelegramHtml(e.message)}\nAnh/chị thử đăng tay rồi bấm "Đã đăng".`, close: false }
  } finally {
    sending.delete(post.id)
  }
}

/** What to tell the person; `close` takes the buttons away. */
async function press(actor: ActorContext, action: Exclude<DailyAction, 'drop' | 'back'>, id: string, version: string, now: Date): Promise<{ text: string; close: boolean; resend?: DailyPost }> {
  const db = admin()
  const { data, error } = await db.from('share_kit_posts').select(COLUMNS).eq('id', id).eq('website_id', cmsWebsiteId()).maybeSingle()
  if (error) throw new Error(error.message)
  const post = data ? toPost(data as Record<string, unknown>) : null
  if (!post) return { text: 'Bài này không còn nữa.', close: true }
  const name = `<b>${CHANNEL_SPECS[post.channel].label}</b> · ${escapeTelegramHtml(post.title)}`
  if (post.status === 'shared') return { text: `${name}\nBài đã được ghi nhận đăng trước đó.`, close: true }
  if (!OPEN_STATUSES.includes(post.status)) return { text: `${name}\nBài đã được bỏ hoặc trả lại trước đó.`, close: true }

  if (action === 'later') {
    const { error: failed } = await db.from('share_kit_posts').update({ remind_on: addDays(vnDay(now), 1) }).eq('id', id).in('status', OPEN_STATUSES)
    if (failed) throw new Error(failed.message)
    return { text: `⏰ Sáng mai em nhắc lại:\n${name}`, close: true }
  }
  if (action === 'drop_yes') {
    const { error: failed } = await db.from('share_kit_posts').update({ status: 'archived' }).eq('id', id).in('status', OPEN_STATUSES)
    if (failed) throw new Error(failed.message)
    await audit(actor, 'share_kit.archive', id)
    return { text: `🗑 Đã cất vào Lưu trữ:\n${name}`, close: true }
  }

  const current = shareVersion(post)
  const changed = { text: `${name}\nBài đã được sửa sau khi gửi tin này. Em gửi lại bản mới bên dưới. Nếu đã đăng bản cũ, anh/chị vẫn bấm "Đã đăng" ở tin mới.`, close: true, resend: post }
  if (!current.startsWith(version)) return changed
  if (action === 'fanpage') return publish(actor, post, name, current)
  const { data: outcome, error: failed } = await db.rpc('share_kit_mark_posted', { p_post: id, p_actor: actor.userId, p_version: current })
  if (failed) throw new Error(failed.message)
  if (outcome === 'changed') return changed
  if (outcome !== 'ok') return { text: `${name}\nBài đã được xử lý trước đó.`, close: true }
  await audit(actor, 'share_kit.shared', id)
  return { text: `✅ Đã ghi nhận đăng:\n${name}`, close: true }
}

/** True when the button belongs to the daily message. */
export async function handleDailyPress(q: Press, now = new Date()): Promise<boolean> {
  const parsed = parseDailyCallback(q.data ?? '')
  if (!parsed) return false
  const answer = (text?: string) => callTelegram('answerCallbackQuery', { callback_query_id: q.id, ...(text ? { text, show_alert: true } : {}) }).catch(() => undefined)
  const chat = q.message?.chat
  const actor = chat?.type === 'private' ? await actorOfTelegram(q.from.id) : null
  if (!chat || !q.message || !actor) {
    await answer('Tài khoản Telegram này không có quyền đăng bài.')
    return true
  }
  await answer()
  const buttons = (reply_markup: unknown) => callTelegram('editMessageReplyMarkup', { chat_id: chat.id, message_id: q.message!.message_id, reply_markup }).catch(() => undefined)
  if (parsed.action === 'drop') {
    await buttons(dailyKeyboard(parsed.id, parsed.version, adminUrl, { confirmDrop: true }))
    return true
  }
  const allButtons = async () => {
    const { data } = await admin().from('share_kit_posts').select('channel').eq('id', parsed.id).maybeSingle()
    return dailyKeyboard(parsed.id, parsed.version, adminUrl, { fanpage: canFanpage(s(data?.channel), await shareContent()) })
  }
  if (parsed.action === 'back') {
    await buttons(await allButtons())
    return true
  }
  // Posting takes some seconds: no buttons meanwhile, so nobody presses twice.
  const hidden = parsed.action === 'fanpage'
  if (hidden) await buttons({ inline_keyboard: [] })
  try {
    const out = await press(actor, parsed.action, parsed.id, parsed.version, now)
    if (out.close && !hidden) await buttons({ inline_keyboard: [] })
    if (!out.close && hidden) await buttons(await allButtons())
    await sendHtml(chat.id, out.text)
    if (out.resend) await sendPost(chat.id, out.resend, await shareContent())
  } catch (error) {
    console.error('[nhac-dang-bai] button failed', { action: parsed.action, id: parsed.id, error: error instanceof Error ? error.message : 'unknown' })
    if (hidden) await buttons(await allButtons().catch(() => dailyKeyboard(parsed.id, parsed.version, adminUrl)))
    await sendHtml(chat.id, `Chưa ghi nhận được. Anh/chị thử bấm lại, hoặc xử lý trong Admin: ${adminUrl}`)
  }
  return true
}
