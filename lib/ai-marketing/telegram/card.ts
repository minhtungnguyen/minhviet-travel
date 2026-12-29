import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import type { ArticleBlock } from '@/modules/content/schemas/content.schema'
import type { DraftCheck } from '@/lib/ai-marketing/draft'
import { escapeTelegramHtml as e } from '@/lib/telegram'
import { photoCallback } from '@/lib/ai-marketing/telegram/photo-card'

/**
 * Duyệt bài qua Telegram: the pure part (tested). Like signing a letter
 * from the phone: the draft arrives in the approver's private chat with the
 * bot, and each button is tied to the exact version that was shown.
 */

export const ACTION_TTL_MS = 7 * 86_400_000
export const LINK_TTL_MS = 15 * 60_000
const MESSAGE_MAX = 3800

export type CardAction = 'publish' | 'schedule' | 'edit' | 'drop' | 'undo'
const CODES: Record<CardAction, string> = { publish: 'p', schedule: 's', edit: 'e', drop: 'd', undo: 'u' }
const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'

// --- Secrets: all derived from the bot token, so nothing new to set on the server.
const sign = (botToken: string, purpose: string, value = '') => createHmac('sha256', botToken).update(`minhviet:${purpose}:${value}`).digest()

/** Sent to Telegram with setWebhook; Telegram repeats it in a header on every call. */
export const webhookSecret = (botToken: string) => sign(botToken, 'webhook').toString('hex')

export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

/** Seal of a stored link: a row edited by hand in the settings table is refused. */
export const linkSeal = (botToken: string, userId: string, telegramId: number) => sign(botToken, 'link', `${userId}|${telegramId}`).toString('hex')

/** One-time style code for t.me/<bot>?start=<code>: user id + expiry + signature, 48 characters. A code only works for the purpose it was made for. */
export function makeStartCode(botToken: string, userId: string, now = Date.now(), purpose = 'start'): string {
  const head = Buffer.alloc(20)
  Buffer.from(userId.replace(/-/g, ''), 'hex').copy(head)
  head.writeUInt32BE(Math.floor((now + LINK_TTL_MS) / 1000), 16)
  return Buffer.concat([head, sign(botToken, purpose, head.toString('hex')).subarray(0, 16)]).toString('base64url')
}

export function readStartCode(botToken: string, code: string, now = Date.now(), purpose = 'start'): string | null {
  if (!/^[A-Za-z0-9_-]{48}$/.test(code)) return null
  const raw = Buffer.from(code, 'base64url')
  const head = raw.subarray(0, 20)
  if (!timingSafeEqual(raw.subarray(20), sign(botToken, purpose, head.toString('hex')).subarray(0, 16))) return null
  if (head.readUInt32BE(16) * 1000 < now) return null
  return head.subarray(0, 16).toString('hex').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5')
}

// --- Buttons

export type ArticleVersion = { title: string; excerpt: string | null; body: unknown; coverImagePath: string | null; featuredMediaId: string | null }

/** Changes whenever what the visitor would read changes; an old card then cannot publish a newer text. */
export function versionOf(a: ArticleVersion): string {
  const stable = (v: unknown): unknown =>
    Array.isArray(v) ? v.map(stable) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, x]) => [k, stable(x)])) : v
  return createHash('sha256').update(JSON.stringify([a.title, a.excerpt ?? '', stable(a.body), a.coverImagePath, a.featuredMediaId])).digest('hex').slice(0, 10)
}

/** Telegram allows 64 bytes. */
export const callbackData = (action: CardAction, jobId: string, version: string) => `am:${CODES[action]}:${jobId}:${version}`

export function parseCallback(data: string): { action: CardAction; jobId: string; version: string } | null {
  const m = new RegExp(`^am:([psedu]):(${UUID}):([0-9a-f]{10})$`).exec(data)
  if (!m) return null
  const action = (Object.keys(CODES) as CardAction[]).find((k) => CODES[k] === m[1])!
  return { action, jobId: m[2], version: m[3] }
}

export type Keyboard = { inline_keyboard: ({ text: string; callback_data: string } | { text: string; url: string })[][] }

export function cardKeyboard(jobId: string, version: string, editUrl: string, blocked: boolean): Keyboard {
  const b = (text: string, action: CardAction) => ({ text, callback_data: callbackData(action, jobId, version) })
  return {
    inline_keyboard: [
      ...(blocked ? [] : [[b('✅ Đăng ngay', 'publish'), b('🕗 Hẹn 08:00', 'schedule')]]),
      [{ text: '🖼 Thêm ảnh', callback_data: photoCallback('ask', jobId) }, b('✏️ Cần sửa', 'edit'), b('🗑 Bỏ', 'drop')],
      [{ text: 'Mở trên web', url: editUrl }],
    ],
  }
}

// --- Text

function blockHtml(b: ArticleBlock): string {
  switch (b.type) {
    case 'heading':
      return `<b>${e(b.text)}</b>`
    case 'paragraph':
    case 'callout':
    case 'quote':
      return e(b.text)
    case 'list':
      return b.items.map((i, n) => `${b.ordered ? `${n + 1}.` : '•'} ${e(i)}`).join('\n')
    case 'faq':
      return b.items.map((i) => `<b>${e(i.question)}</b>\n${e(i.answer)}`).join('\n')
    case 'cta':
      return `[Nút: ${e(b.label)}] ${e(b.title)}`
    default:
      return '[Ảnh trong bài]'
  }
}

/** Joins pieces into messages under Telegram's limit, never cutting inside a tag or an escaped character. */
export function packMessages(pieces: string[], max = MESSAGE_MAX): string[] {
  const out: string[] = []
  let current = ''
  const lines = pieces.flatMap((p) => (p.length <= max ? [p] : p.split('\n').flatMap((l) => splitLong(l, max))))
  for (const piece of lines) {
    if (current && current.length + piece.length + 2 > max) {
      out.push(current)
      current = ''
    }
    current = current ? `${current}\n\n${piece}` : piece
  }
  if (current) out.push(current)
  return out
}

function splitLong(line: string, max: number): string[] {
  if (line.length <= max) return [line]
  const out: string[] = []
  let current = ''
  // Only plain text gets this long (headings are at most 300 characters), so words are safe cut points.
  for (const word of line.split(' ')) {
    if (current && current.length + word.length + 1 > max) {
      out.push(current)
      current = ''
    }
    current = current ? `${current} ${word}` : word
  }
  if (current) out.push(current)
  return out
}

export type DraftCard = { title: string; excerpt: string | null; body: ArticleBlock[]; topic: string; checks: DraftCheck[]; sources: { title: string; url: string }[] }

/** The full article, then the decision message that carries the buttons. */
export function draftMessages(card: DraftCard): { article: string[]; decision: string } {
  const article = packMessages([`📝 <b>${e(card.title)}</b>`, ...(card.excerpt ? [`<i>${e(card.excerpt)}</i>`] : []), ...card.body.map(blockHtml)])
  const errors = card.checks.filter((c) => c.level === 'error')
  const warns = card.checks.filter((c) => c.level === 'warn')
  const lines = [`<b>Duyệt bài:</b> ${e(card.title)}`, `Chủ đề: ${e(card.topic)}`]
  if (errors.length) lines.push('', '🔴 <b>Có lỗi, phải sửa trên web trước khi đăng:</b>', ...errors.slice(0, 6).map((c) => `• ${e(c.message.slice(0, 200))}`))
  if (warns.length) lines.push('', '🟡 Cần để ý:', ...warns.slice(0, 6).map((c) => `• ${e(c.message.slice(0, 200))}`))
  if (card.sources.length) lines.push('', 'Nguồn:', ...card.sources.slice(0, 6).map((s) => `• <a href="${e(s.url).replace(/"/g, '&quot;')}">${e(s.title.slice(0, 120))}</a>`))
  return { article, decision: lines.join('\n') }
}

/** The next 08:00 in Vietnam, at least 15 minutes away. */
export function nextEightAm(now = new Date()): Date {
  const vn = new Date(now.getTime() + 7 * 3_600_000)
  const at = new Date(Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate(), 1, 0, 0))
  if (at.getTime() < now.getTime() + 15 * 60_000) at.setUTCDate(at.getUTCDate() + 1)
  return at
}

/** Between 22:00 and 07:00 the phone does not ring. */
export function quietHours(now = new Date()): boolean {
  const h = (now.getUTCHours() + 7) % 24
  return h >= 22 || h < 7
}

export const editPrompt = (title: string, jobId: string) => `✏️ Trả lời tin này để ghi điều cần sửa cho bài: ${title.slice(0, 200)}\nMã bài: ${jobId}`
export const jobIdOfPrompt = (text: string) => new RegExp(`Mã bài: (${UUID})$`).exec(text.trim())?.[1] ?? null
