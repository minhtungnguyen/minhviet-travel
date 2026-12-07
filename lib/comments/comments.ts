/**
 * Brief mục 19: rules for visitor comments/questions on tour and article
 * pages. Pure functions only (no I/O) so they are unit-tested.
 */

export type CommentKind = 'QUESTION' | 'EXPERIENCE' | 'COMMENT'
export type CommentStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SPAM'
export type CommentVariant = 'tour' | 'article'

/** One approved post as the public site shows it. Never carries the email. */
export type PublicComment = {
  id: string
  kind: CommentKind
  authorName: string
  body: string
  createdAt: string
  isStaffReply: boolean
  verifiedBooking: boolean
  replies: PublicComment[]
}

export const PUBLIC_COMMENT_COLUMNS =
  'id, kind, parent_id, author_name, body, is_staff_reply, verified_booking, created_at'

export type PublicCommentRow = {
  id: string
  kind: CommentKind
  parent_id: string | null
  author_name: string
  body: string
  is_staff_reply: boolean
  verified_booking: boolean
  created_at: string
}

/** Pages that accept posts, and which kinds each takes. */
const PAGE_RULES: { pattern: RegExp; variant: CommentVariant; kinds: CommentKind[] }[] = [
  { pattern: /^\/tour\/[a-z0-9-]{1,120}$/, variant: 'tour', kinds: ['QUESTION', 'EXPERIENCE'] },
  { pattern: /^\/tour-ghep-(quoc-te|trong-nuoc)\/[a-z0-9-]{1,160}$/, variant: 'tour', kinds: ['QUESTION', 'EXPERIENCE'] },
  { pattern: /^\/tin-tuc\/[a-z0-9-]{1,200}$/, variant: 'article', kinds: ['COMMENT'] },
]

export function pageVariant(path: string): CommentVariant | null {
  return PAGE_RULES.find((r) => r.pattern.test(path))?.variant ?? null
}

export function kindAllowed(path: string, kind: string): kind is CommentKind {
  const rule = PAGE_RULES.find((r) => r.pattern.test(path))
  return Boolean(rule && (rule.kinds as string[]).includes(kind))
}

/** Top-level posts newest first, each with its staff replies oldest first. */
export function buildThreads(rows: PublicCommentRow[]): PublicComment[] {
  const toPublic = (r: PublicCommentRow): PublicComment => ({
    id: r.id,
    kind: r.kind,
    authorName: r.author_name,
    body: r.body,
    createdAt: r.created_at,
    isStaffReply: r.is_staff_reply,
    verifiedBooking: r.verified_booking,
    replies: [],
  })
  const top = rows.filter((r) => !r.parent_id).map(toPublic)
  const byId = new Map(top.map((c) => [c.id, c]))
  for (const r of rows) {
    if (r.parent_id) byId.get(r.parent_id)?.replies.push(toPublic(r))
  }
  for (const c of top) c.replies.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  return top.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export const COMMENT_LIMITS = {
  nameMin: 2,
  nameMax: 60,
  bodyMin: 5,
  bodyMax: 2000,
  /** A human needs at least this long to read the form and type. */
  minFillMs: 3000,
  perTenMinutes: 3,
  perDay: 10,
} as const

export type CommentCheck =
  | { ok: true; spam: boolean }
  | { ok: false; field?: 'authorName' | 'authorEmail' | 'body'; message: string }

const LINK = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|vn|info|xyz|top|ru|cn|io|me|link|site|online|shop)\b)/i
const EMAIL_IN_TEXT = /[^\s@]+@[^\s@]+\.[a-z]{2,}/i
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
/** 9+ digits once spaces, dots and dashes are removed: phone, CCCD, passport, card. */
function hasLongNumber(text: string): boolean {
  return /\d[\d\s.\-]{7,}\d/.test(text) && (text.match(/\d[\d\s.\-]{7,}\d/g) ?? []).some((m) => m.replace(/\D/g, '').length >= 9)
}

export function normalizeText(value: string): string {
  return value.replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim()
}

/**
 * Validates what a visitor typed. Returns a message in Vietnamese for the
 * visitor, or ok (with spam=true when it hits a blocked word: kept for staff
 * to look at, never shown).
 */
export function checkComment(
  input: { authorName: string; authorEmail?: string; body: string },
  blockedWords: string[] = [],
): CommentCheck {
  const name = normalizeText(input.authorName)
  const body = normalizeText(input.body)
  const email = input.authorEmail?.trim() ?? ''
  if (name.length < COMMENT_LIMITS.nameMin || name.length > COMMENT_LIMITS.nameMax) {
    return { ok: false, field: 'authorName', message: `Tên hiển thị từ ${COMMENT_LIMITS.nameMin} đến ${COMMENT_LIMITS.nameMax} ký tự.` }
  }
  if (LINK.test(name) || /\d{6,}/.test(name)) return { ok: false, field: 'authorName', message: 'Tên hiển thị không chứa đường link hay số điện thoại.' }
  if (email && (email.length > 120 || !EMAIL.test(email))) return { ok: false, field: 'authorEmail', message: 'Email chưa đúng định dạng.' }
  if (body.length < COMMENT_LIMITS.bodyMin) return { ok: false, field: 'body', message: 'Nội dung hơi ngắn, bạn viết thêm một chút nhé.' }
  if (body.length > COMMENT_LIMITS.bodyMax) return { ok: false, field: 'body', message: `Nội dung tối đa ${COMMENT_LIMITS.bodyMax} ký tự.` }
  if (LINK.test(body)) return { ok: false, field: 'body', message: 'Vui lòng không gắn đường link trong nội dung.' }
  if (EMAIL_IN_TEXT.test(body) || hasLongNumber(body)) {
    return {
      ok: false,
      field: 'body',
      message: 'Vì an toàn cho bạn, vui lòng không ghi số điện thoại, email hay số giấy tờ vào nội dung. Email có thể điền vào ô riêng (không hiện công khai).',
    }
  }
  const haystack = `${name}\n${body}`.toLowerCase()
  const spam = blockedWords.some((w) => w.trim() && haystack.includes(w.trim().toLowerCase())) || /(.)\1{9,}/.test(body)
  return { ok: true, spam }
}

export const KIND_LABEL: Record<CommentKind, string> = {
  QUESTION: 'Câu hỏi',
  EXPERIENCE: 'Trải nghiệm',
  COMMENT: 'Bình luận',
}

export const STATUS_LABEL: Record<CommentStatus, string> = {
  PENDING: 'Chờ duyệt',
  APPROVED: 'Đang hiện',
  REJECTED: 'Đã ẩn',
  SPAM: 'Spam',
}
