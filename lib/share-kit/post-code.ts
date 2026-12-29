import { CHANNEL_SPECS, type ShareChannel, type ShareContentType } from '@/lib/share-kit/share-kit'

/**
 * Mã bài: the short code each social post carries (HQ47), so a customer who
 * writes to Zalo or calls can still be traced back to the post, where a link
 * with UTM tags cannot follow them. Pure, client-safe, no I/O.
 *
 * Like the number on a shop's discount flyer: "nhắn mã HQ47", and whoever
 * answers knows which stack of flyers it came from.
 *
 * The code is made by the database (migration 0075) and added only when the
 * post is shown or copied, never saved into the caption: a changed caption
 * sends an approved post back to "Chờ duyệt".
 */

const CODE = /^[A-Z]{2}\d{2,3}$/
export const isPostCode = (v: unknown): v is string => typeof v === 'string' && CODE.test(v)

// "HQ47" as one word in any case; "mã HQ 47" / "mã: hq-47" also with a gap.
const AFTER_MA = /(?<![\p{L}\p{N}])m[ãa](?:\s+(?:số|bài|là))*\s*[:"“'(]*\s*([a-z]{2})[ .-]?(\d{2,3})(?![\p{L}\p{N}])/giu
const BARE = /(?<![\p{L}\p{N}])([a-z]{2})(\d{2,3})(?![\p{L}\p{N}])/giu

/** Things in a chat that look like a post code, those after "mã" first. The database says which ones are real. */
export function findPostCodes(text: string): string[] {
  const t = text.normalize('NFC')
  const found = [...t.matchAll(AFTER_MA), ...t.matchAll(BARE)].map((m) => `${m[1]}${m[2]}`.toUpperCase())
  return [...new Set(found)].filter(isPostCode).slice(0, 10)
}

/** What staff type in "Mã bài": "hq 47" → "HQ47". '' when it is not a code. */
export const normalizePostCode = (v: string) => {
  const code = v.replace(/[\s.-]+/g, '').toUpperCase()
  return isPostCode(code) ? code : ''
}

export type PostCodeLines = Record<ShareContentType, string>

/** "Nhắn mã HQ47 để nhận lịch trình." from the sentence in the CMS; '' = no code yet, or the sentence was emptied. */
export const postCodeLine = (lines: PostCodeLines, type: ShareContentType, code: string) => (isPostCode(code) ? lines[type].replaceAll('{ma}', code).trim() : '')

/** The post exactly as staff should publish it: the line goes above the closing hashtags, and links name the post. */
export function postWithCode(post: { channel: ShareChannel; caption: string; shareUrl: string; postCode: string }, line: string): { caption: string; shareUrl: string } {
  if (!isPostCode(post.postCode)) return { caption: post.caption, shareUrl: post.shareUrl }
  const tag = (s: string) => s.replaceAll('utm_content=share-kit', `utm_content=${post.postCode}`)
  const caption = tag(post.caption).trim()
  const shareUrl = tag(post.shareUrl)
  if (!line) return { caption, shareUrl }
  // Closing hashtags on lines of their own; a tag inside a sentence stays where it is.
  const closing = /\n\s*((?:#[^\s#]+\s*)+)$/.exec(caption)
  const full = closing ? `${caption.slice(0, closing.index).trimEnd()}\n\n${line}\n\n${closing[1]}` : `${caption}\n\n${line}`
  return { caption: full.length > CHANNEL_SPECS[post.channel].maxCaption ? caption : full, shareUrl }
}
