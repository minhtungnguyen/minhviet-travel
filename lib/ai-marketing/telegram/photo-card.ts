import type { Keyboard } from '@/lib/ai-marketing/telegram/card'

/**
 * Gửi ảnh cho bài qua Telegram: the pure part (tested). Like handing a photo
 * to the editor across the table: "for this article", "this is ours", done.
 *
 * Nothing is remembered between taps: the bot's question replies to the
 * photo, so the photo comes back with the button press, and the button
 * carries the article.
 */

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'

/** Whose photo it is. Stored on the Library row (source, license_status). */
export type PhotoOwner = 'own' | 'partner' | 'web'
export const PHOTO_OWNERS: Record<PhotoOwner, { label: string; button: string; license: string }> = {
  own: { label: 'Minh Việt chụp', button: '📷 Minh Việt chụp', license: 'own' },
  partner: { label: 'Đối tác gửi', button: '🤝 Đối tác gửi', license: 'partner' },
  web: { label: 'Lấy trên mạng', button: '🌐 Lấy trên mạng', license: 'web_one_article' },
}
/** A photo with this licence belongs to one article: the image picker never offers it for another. */
export const ONE_ARTICLE_LICENSE = PHOTO_OWNERS.web.license

export type PhotoAction = 'ask' | 'pick' | 'cancel' | 'restore' | PhotoOwner
const CODES: Record<PhotoAction, string> = { ask: 'a', pick: 'c', cancel: 'x', restore: 'r', own: 'm', partner: 'd', web: 'w' }

/** `key` (which photo) only goes with "restore". At most 52 of Telegram's 64 bytes. */
export const photoCallback = (action: PhotoAction, jobId: string, key?: string) => `ap:${CODES[action]}:${jobId}${key ? `:${key}` : ''}`

export function parsePhotoCallback(data: string): { action: PhotoAction; jobId: string; key: string | null } | null {
  const m = new RegExp(`^ap:([acxrmdw]):(${UUID})(?::([0-9a-f]{10}))?$`).exec(data)
  if (!m) return null
  const action = (Object.keys(CODES) as PhotoAction[]).find((k) => CODES[k] === m[1])!
  return { action, jobId: m[2], key: m[3] ?? null }
}

export const isPhotoOwner = (action: PhotoAction): action is PhotoOwner => action in PHOTO_OWNERS

const PROMPT_START = '🖼 Trả lời tin này bằng một ảnh'
export const photoPrompt = (title: string, jobId: string) => `${PROMPT_START} để làm ảnh bìa cho bài: ${title.slice(0, 200)}\nMã bài: ${jobId}`
export const isPhotoPrompt = (text: string) => text.startsWith(PROMPT_START)

export function ownerKeyboard(jobId: string): Keyboard {
  const b = (action: PhotoOwner) => ({ text: PHOTO_OWNERS[action].button, callback_data: photoCallback(action, jobId) })
  return { inline_keyboard: [[b('own'), b('partner')], [b('web')], [{ text: 'Không dùng ảnh này', callback_data: photoCallback('cancel', jobId) }]] }
}

export type DraftChoice = { jobId: string; title: string; hasPhoto: boolean }

/** Drafts still on the default cover come first: the photo is most likely for one of them. */
export function draftKeyboard(drafts: DraftChoice[], max = 8): Keyboard {
  const ordered = [...drafts].sort((a, b) => Number(a.hasPhoto) - Number(b.hasPhoto)).slice(0, max)
  return { inline_keyboard: ordered.map((d) => [{ text: `${d.hasPhoto ? '' : '🖼 '}${d.title.length > 58 ? `${d.title.slice(0, 57)}…` : d.title}`, callback_data: photoCallback('pick', d.jobId) }]) }
}

/** The draft a bot message is about when it carries no button: every one of them shows the title. */
export function draftOfText(text: string, drafts: DraftChoice[]): string | null {
  const found = drafts.filter((d) => text.includes(d.title))
  return found.length === 1 ? found[0].jobId : null
}

// --- What was sent

export type PhotoMessage = {
  message_id: number
  caption?: string
  media_group_id?: string
  photo?: { file_id: string; width: number; height: number; file_size?: number }[]
  document?: { file_id: string; mime_type?: string; file_name?: string; file_size?: number }
}
export type SentPhoto = { fileId: string; width: number | null; height: number | null }

/** Telegram lets a bot download at most 20 MB. */
const MAX_BYTES = 20 * 1024 * 1024

/** The photo of a message; a text for the sender when it cannot be used; null when there is no file at all. */
export function readSentPhoto(m: PhotoMessage): SentPhoto | { problem: string } | null {
  if (m.photo?.length) {
    const best = m.photo.reduce((a, b) => (b.width * b.height > a.width * a.height ? b : a))
    return { fileId: best.file_id, width: best.width, height: best.height }
  }
  const d = m.document
  if (!d) return null
  if (/^image\/hei[cf]/i.test(d.mime_type ?? '') || /\.hei[cf]$/i.test(d.file_name ?? '')) return { problem: 'Đây là ảnh HEIC của iPhone, web không hiện được. Anh/chị gửi lại dạng ảnh thường (chọn Ảnh, không chọn Tệp).' }
  if (!/^image\/(jpeg|png|webp|avif)$/i.test(d.mime_type ?? '')) return { problem: 'Em chỉ nhận ảnh JPG, PNG hoặc WebP để làm ảnh bìa.' }
  if ((d.file_size ?? 0) > MAX_BYTES) return { problem: 'Ảnh nặng hơn 20 MB nên Telegram không cho tải. Anh/chị gửi lại dạng ảnh thường (chọn Ảnh, không chọn Tệp).' }
  return { fileId: d.file_id, width: null, height: null }
}

/** Below this the cover would be a blur. */
export const MIN_LONG_SIDE = 500

/** Said before the photo is used, so a better one can be sent instead. */
export function photoWarning(width: number | null, height: number | null): string | null {
  if (!width || !height) return null
  if (height > width) return 'Ảnh dọc: lên bìa sẽ bị cắt trên dưới, ảnh ngang đẹp hơn.'
  if (width < 1000) return `Ảnh hơi nhỏ (${width}×${height}): lên bìa có thể mờ, nên từ 1200 trở lên.`
  return null
}

/** "Nguồn: Báo Quảng Ninh" typed with the photo → the small credit on the cover. */
export function creditOfCaption(caption: string | undefined): string | null {
  const text = (caption ?? '').replace(/\s+/g, ' ').replace(/^(nguồn|ảnh|nguồn ảnh)\s*:\s*/i, '').trim()
  return text ? text.slice(0, 80) : null
}
