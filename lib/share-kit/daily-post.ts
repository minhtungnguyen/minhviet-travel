import { createHash } from 'node:crypto'
import { escapeTelegramHtml as e } from '@/lib/telegram'
import { CHANNEL_SPECS, SHARE_CHANNELS, type ShareChannel, type ShareContentType, type ShareStatus } from '@/lib/share-kit/share-kit'
import type { Keyboard } from '@/lib/ai-marketing/telegram/card'

/**
 * Tin nhắc đăng bài 08:00: the pure part (tested). Each morning one story
 * goes to the approver's Telegram, ready to paste on each channel.
 *
 * Like a kitchen that sets one tray on the counter every morning: the waiter
 * carries it out and crosses it off, instead of looking for it in the kitchen.
 */

/** TikTok posts are scripts for a video, so they cannot be pasted and posted. */
export const DAILY_CHANNELS = SHARE_CHANNELS.filter((c): c is Exclude<ShareChannel, 'tiktok'> => c !== 'tiktok')
const OPEN: readonly ShareStatus[] = ['draft', 'pending', 'approved']
/** An older story comes back when its event is this close. */
const EVENT_SOON_DAYS = 14
/** A topic nobody touched stops counting as open after this many days. */
const OPEN_DAYS = 10

export type DailyPost = {
  id: string
  contentType: ShareContentType
  contentRef: string
  title: string
  channel: ShareChannel
  caption: string
  shareUrl: string
  imageUrl: string
  status: ShareStatus
  postCode: string
  createdAt: string
  scheduledAt: string
  offeredAt: string
  remindOn: string
  /** Written by the AI from news; false = advice, a tour or an offer. */
  fromNews: boolean
  /** Newest source date of the story, YYYY-MM-DD. */
  newestSource: string | null
  /** How old that news may be. */
  maxAgeDays: number
  /** The page is on the website now. */
  live: boolean
}

export const vnDay = (d: Date | string) => new Date(new Date(d).getTime() + 7 * 3_600_000).toISOString().slice(0, 10)
export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)

/** Days named in a title: "từ 1 đến 9/1/2027", "26-27/12". A missing year is the one nearest to when the post was written. */
export function titleDates(title: string, createdAt: string): { from: string; to: string } | null {
  const found: string[] = []
  const day = (d: string, m: string, y?: string) => {
    const years = y ? [Number(y)] : [-1, 0, 1].map((n) => new Date(createdAt).getUTCFullYear() + n)
    const options = years.map((year) => new Date(Date.UTC(year, Number(m) - 1, Number(d)))).filter((t) => t.getUTCMonth() === Number(m) - 1 && t.getUTCDate() === Number(d))
    options.sort((a, b) => Math.abs(a.getTime() - Date.parse(createdAt)) - Math.abs(b.getTime() - Date.parse(createdAt)))
    if (options[0]) found.push(options[0].toISOString().slice(0, 10))
  }
  for (const [text, start, d, m, y] of title.normalize('NFC').matchAll(/(?<![\d/])(?:(\d{1,2})\s*(?:-|–|—|đến)\s*)?(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?(?![\d/])/g)) {
    if (text === '24/7') continue
    if (start && Number(start) <= Number(d)) day(start, m, y)
    day(d, m, y)
  }
  found.sort()
  return found.length ? { from: found[0], to: found[found.length - 1] } : null
}

/** The day by which the post should go out; null = too old, or its event is over. */
export function bestBefore(p: DailyPost, today: string): string | null {
  const event = titleDates(p.title, p.createdAt)
  if (event && event.to < today) return null
  const eventDay = event ? (event.from >= today ? event.from : event.to) : null
  if (!p.fromNews) return eventDay ?? '9999-12-31'
  const last = p.newestSource ? addDays(p.newestSource, p.maxAgeDays) : null
  if (last && last >= today) return eventDay && eventDay < last ? eventDay : last
  return eventDay && eventDay <= addDays(today, EVENT_SOON_DAYS) ? eventDay : null
}

const topicOf = (p: DailyPost) => `${p.contentType}:${p.contentRef}`

export type DailyPick = { kind: 'new' | 'again' | 'full'; posts: DailyPost[]; open: number } | { kind: 'sent_today' } | { kind: 'empty' }

/** One story a day: "Để mai" first, then the story that runs out of time soonest. */
export function pickDaily(posts: DailyPost[], now: Date, maxOpen: number): DailyPick {
  const today = vnDay(now)
  if (posts.some((p) => p.offeredAt && vnDay(p.offeredAt) === today)) return { kind: 'sent_today' }
  const done = new Set(posts.filter((p) => p.status === 'shared').map((p) => `${topicOf(p)}:${p.channel}`))
  const rows = posts.flatMap((p) => {
    if (!OPEN.includes(p.status) || p.channel === 'tiktok' || !p.live || done.has(`${topicOf(p)}:${p.channel}`)) return []
    if (p.scheduledAt && vnDay(p.scheduledAt) > today) return []
    const by = bestBefore(p, today)
    return by ? [{ p, by }] : []
  })
  type Row = (typeof rows)[number]
  /** The first row's story, one post per channel: the furthest along, then the newest. */
  const story = (list: Row[]): DailyPost[] => {
    const same = list.filter((r) => topicOf(r.p) === topicOf(list[0].p)).map((r) => r.p)
    same.sort((a, b) => OPEN.indexOf(b.status) - OPEN.indexOf(a.status) || b.createdAt.localeCompare(a.createdAt))
    return DAILY_CHANNELS.flatMap((c) => same.find((p) => p.channel === c) ?? [])
  }

  const due = rows.filter((r) => r.p.remindOn && r.p.remindOn <= today).sort((a, b) => a.p.remindOn.localeCompare(b.p.remindOn) || a.by.localeCompare(b.by))
  const waiting = rows.filter((r) => r.p.offeredAt && !r.p.remindOn && vnDay(r.p.offeredAt) >= addDays(today, -OPEN_DAYS)).sort((a, b) => a.p.offeredAt.localeCompare(b.p.offeredAt))
  const open = new Set(waiting.map((r) => topicOf(r.p))).size
  if (due.length) return { kind: 'again', posts: story(due), open }
  if (open >= maxOpen) return { kind: 'full', posts: story(waiting), open }
  // A story already sent once is not sent again as new through a second copy of the same post.
  const sentBefore = new Set(posts.filter((p) => p.offeredAt).map(topicOf))
  const fresh = rows.filter((r) => !sentBefore.has(topicOf(r.p))).sort((a, b) => a.by.localeCompare(b.by) || b.p.createdAt.localeCompare(a.p.createdAt))
  if (fresh.length) return { kind: 'new', posts: story(fresh), open }
  return waiting.length ? { kind: 'full', posts: story(waiting), open } : { kind: 'empty' }
}

// --- Telegram message

/** Same text as md5() in share_kit_mark_posted (migration 0077). */
export const shareVersion = (p: { caption: string; shareUrl: string; imageUrl: string }) => createHash('md5').update(`${p.caption}\n${p.shareUrl}\n${p.imageUrl}`).digest('hex')

export type DailyAction = 'fanpage' | 'posted' | 'later' | 'drop' | 'drop_yes' | 'back'
const CODES: Record<DailyAction, string> = { fanpage: 'f', posted: 'p', later: 'l', drop: 'd', drop_yes: 'x', back: 'b' }
const CALLBACK = /^sk:([fpldxb]):([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}):([0-9a-f]{10})$/

/** Telegram allows 64 bytes, so the version travels as its first 10 characters. */
export const dailyCallback = (action: DailyAction, id: string, version: string) => `sk:${CODES[action]}:${id}:${version.slice(0, 10)}`

export function parseDailyCallback(data: string): { action: DailyAction; id: string; version: string } | null {
  const m = CALLBACK.exec(data)
  return m ? { action: (Object.keys(CODES) as DailyAction[]).find((k) => CODES[k] === m[1])!, id: m[2], version: m[3] } : null
}

export function dailyKeyboard(id: string, version: string, adminUrl: string, { confirmDrop = false, fanpage = false } = {}): Keyboard {
  const b = (text: string, action: DailyAction) => ({ text, callback_data: dailyCallback(action, id, version) })
  return {
    inline_keyboard: confirmDrop
      ? [[b('🗑 Bỏ hẳn, không mở lại được', 'drop_yes')], [b('Quay lại', 'back')]]
      : [...(fanpage ? [[b('📤 Đăng lên Fanpage', 'fanpage')]] : []), [b('✅ Đã đăng', 'posted')], [b('⏰ Để mai', 'later'), b('🗑 Bỏ', 'drop')], [{ text: 'Sửa trong Admin', url: adminUrl }]],
  }
}

/** Telegram refuses more than 4096 characters. */
const TEXT_MAX = 3900

/** `ready` = caption and link with the post code, exactly as they should be posted. */
export function dailyMessage(p: Pick<DailyPost, 'channel' | 'title' | 'imageUrl'>, ready: { caption: string; shareUrl: string }): string {
  const spec = CHANNEL_SPECS[p.channel]
  const head = `<b>${spec.label}</b> · ${e(p.title)}`
  const tail = [
    ...(spec.clickableLinks ? [] : [`Link cho nút "Tìm hiểu thêm":\n<code>${e(ready.shareUrl)}</code>`]),
    ...(p.imageUrl ? [] : ['🟡 Tin này không kèm được ảnh, anh/chị chọn ảnh khi đăng.']),
  ]
  const full = [head, `Chạm vào khung để sao chép:\n<pre>${e(ready.caption)}</pre>`, ...tail].join('\n\n')
  return full.length <= TEXT_MAX ? full : [head, '🟡 Bài quá dài để gửi qua Telegram, anh/chị sao chép trong Admin.', ...tail].join('\n\n')
}

export function dailyIntro(pick: { kind: 'new' | 'again' | 'full'; posts: DailyPost[]; open: number }): string {
  const what = `<b>${e(pick.posts[0].title)}</b>\nKênh: ${pick.posts.map((p) => CHANNEL_SPECS[p.channel].label).join(', ')}`
  if (pick.kind === 'full') return `📌 Hôm nay chưa gửi bài mới, còn ${pick.open} chủ đề đang chờ. Gửi lại chủ đề cũ nhất:\n${what}`
  // "Hẹn 08:00" sets a day too, but that story was never sent before.
  return `📣 ${pick.kind === 'again' && pick.posts.some((p) => p.offeredAt) ? 'Bài để lại từ hôm trước' : 'Bài nên đăng hôm nay'}:\n${what}`
}

/** Sent right after "Đăng ngay" on an article. */
export const articlePostsIntro = (posts: Pick<DailyPost, 'channel'>[]) =>
  `📣 Bài mạng xã hội cho bài vừa đăng: ${posts.map((p) => CHANNEL_SPECS[p.channel].label).join(', ')}.\nSao chép, đăng lên kênh, rồi bấm "Đã đăng" dưới từng bài.`

// --- Monday report

/** Last week in Việt Nam, Monday 00:00 to Monday 00:00; null when today is not Monday. */
export function lastWeek(now: Date): { from: string; to: string } | null {
  const today = vnDay(now)
  if (new Date(`${today}T00:00:00Z`).getUTCDay() !== 1) return null
  const start = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) - 7 * 3_600_000).toISOString()
  return { from: start(addDays(today, -7)), to: start(today) }
}

export function weekReport(shared: ShareChannel[], leads: number, clicks: number): string {
  const by = SHARE_CHANNELS.map((c) => [CHANNEL_SPECS[c].label, shared.filter((x) => x === c).length] as const).filter(([, n]) => n > 0)
  return [
    `📊 <b>Tuần trước:</b> đã đăng ${shared.length} bài${by.length ? ` (${by.map(([label, n]) => `${label} ${n}`).join(', ')})` : ''}.`,
    `Từ các bài mang mã: ${leads} khách để lại thông tin, ${clicks} lượt bấm Zalo, gọi điện hoặc Messenger trên web.`,
  ].join('\n')
}
