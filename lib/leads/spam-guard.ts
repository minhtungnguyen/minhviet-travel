/**
 * Spam checks for the public lead forms (submitLeadAction).
 *
 * 09/12/2026 13:08 (giờ VN) a bot sent 5 junk requests in 17 seconds
 * through 5 different forms: random-case strings in the name/message,
 * "ngày đi 31/05/1970", 10-digit phones that are not Vietnamese, one
 * email for all, about 1 second between page load and submit.
 *
 * Outcomes:
 *  - `reject`: tell the visitor what to fix (bad phone) or to wait (too
 *    many sends from one IP). Nothing is stored.
 *  - `spam`: stored with status SPAM (Admin → Yêu cầu tư vấn → tab Spam,
 *    staff can press "Không phải spam"), but NO Telegram, email or
 *    webhook. The visitor sees the normal thank-you, so a bot learns
 *    nothing.
 *  - `ok`: a normal lead.
 *
 * Every rule here is pure so it can be unit tested; the action supplies
 * the clock, IP counters and database counts.
 */

/** A person cannot load a page, fill name/phone/email and press Gửi faster than this. */
export const MIN_FILL_MS = 3000
/** Same email: this many earlier requests in the last hour makes the next one spam. */
export const EMAIL_BURST_LIMIT = 3
export const EMAIL_BURST_WINDOW_MS = 60 * 60_000
/** Per IP (a company office can share one IP, so not too tight). */
export const IP_LIMITS = [
  { windowMs: 10 * 60_000, max: 5 },
  { windowMs: 24 * 3_600_000, max: 30 },
] as const

export const PHONE_ERROR = 'Số điện thoại chưa đúng, ví dụ 0912 345 678. Số nước ngoài xin ghi kèm mã quốc gia, ví dụ +82 10 1234 5678.'
export const TOO_MANY_MESSAGE =
  'Bạn vừa gửi nhiều yêu cầu liên tiếp. Vui lòng đợi ít phút rồi gửi lại, hoặc gọi hotline 0934 368 132 để được tư vấn ngay.'

/**
 * Vietnamese mobile/landline (0912 345 678, +84 912…, 84912…, 912 345 678
 * without the 0) or a foreign number written with its country code
 * (+82…, 0082…). A bare 10-digit number like 6977707939 is neither.
 */
export function isAcceptablePhone(value: string): boolean {
  const raw = value.trim()
  if (!raw || /[^\d\s.\-()+]/.test(raw)) return false
  let digits = raw.replace(/\D/g, '')
  if ((raw.startsWith('+') || digits.startsWith('00')) && !/^(\+84|0084)/.test(raw.replace(/[\s.\-()]/g, ''))) {
    const intl = digits.startsWith('00') ? digits.slice(2) : digits
    return intl.length >= 8 && intl.length <= 15
  }
  if (digits.startsWith('0084')) digits = digits.slice(2)
  if (digits.startsWith('84') && (digits.length === 11 || digits.length === 12)) digits = `0${digits.slice(2)}`
  if (/^[35789]\d{8}$/.test(digits)) digits = `0${digits}`
  return /^0[35789]\d{8}$/.test(digits) || /^02\d{9}$/.test(digits)
}

/**
 * Keyboard-mash tokens such as "fLOIIasPemKZMoitROpWj" or "ufaxmQPlwuUkospw":
 * 8+ plain Latin letters (Vietnamese words carry accents, which break the
 * run) with upper case scattered inside, or almost no vowels. Brand names
 * like "VinWonders" or "NovaWorld" have one inner capital and pass.
 */
export function gibberishTokens(text: string): string[] {
  const out: string[] = []
  for (const token of text.match(/[A-Za-z]{8,}/g) ?? []) {
    const innerUpper = (token.slice(1).match(/[A-Z]/g) ?? []).length
    const lower = (token.match(/[a-z]/g) ?? []).length
    const vowels = (token.match(/[aeiouyAEIOUY]/g) ?? []).length
    const mixedCase = innerUpper >= 2 && lower >= 2
    const noVowels = token.length >= 10 && vowels / token.length < 0.15
    if (mixedCase || noVowels) out.push(token)
  }
  return out
}

/** Dates like 31/05/1970 or 1970-05-31 that no real trip has (before 2000 or more than 5 years ahead). */
export function absurdDates(text: string, now: Date): string[] {
  const out: string[] = []
  const maxYear = now.getFullYear() + 5
  const check = (match: string, year: number) => {
    if (year < 2000 || year > maxYear) out.push(match)
  }
  for (const m of text.matchAll(/\b\d{1,2}[/.-]\d{1,2}[/.-](\d{4})\b/g)) check(m[0], Number(m[1]))
  for (const m of text.matchAll(/\b(\d{4})-\d{2}-\d{2}\b/g)) check(m[0], Number(m[1]))
  return out
}

export type SpamInput = {
  /** Hidden "website" box: people never see it, bots fill it. */
  honeypot: string
  /** Milliseconds the form was open in the browser before Gửi; null when the page did not send it. */
  fillMs: number | null
  /** Every free-text value the visitor sent (name, message, group size, places…). */
  texts: string[]
  /** Earlier requests with the same email in the last hour (spam included); null when unknown. */
  recentSameEmail: number | null
  now: Date
}

export type SpamVerdict = { spam: false } | { spam: true; reasons: string[] }

export function assessLead(input: SpamInput): SpamVerdict {
  const reasons: string[] = []
  if (input.honeypot.trim()) reasons.push('Điền vào ô ẩn chỉ máy tự động mới thấy')
  if (input.fillMs !== null && input.fillMs >= 0 && input.fillMs < MIN_FILL_MS) {
    reasons.push(`Gửi quá nhanh (${(input.fillMs / 1000).toFixed(1)} giây sau khi mở trang)`)
  }
  if (input.recentSameEmail !== null && input.recentSameEmail >= EMAIL_BURST_LIMIT) {
    reasons.push(`Cùng email đã gửi ${input.recentSameEmail} yêu cầu trong 1 giờ`)
  }
  const joined = input.texts.join('\n')
  const junk = gibberishTokens(joined)
  const dates = absurdDates(joined, input.now)
  if (junk.length >= 2 || (junk.length === 1 && dates.length > 0)) {
    reasons.push(`Chữ vô nghĩa: ${junk.slice(0, 3).join(', ')}`)
    if (dates.length > 0) reasons.push(`Ngày vô lý: ${dates[0]}`)
  }
  return reasons.length > 0 ? { spam: true, reasons } : { spam: false }
}

/**
 * In-memory sliding window per key (the site runs as one Node process on
 * the VPS). Resets on restart/deploy, which only makes it more lenient.
 */
export function createRateLimiter(limits: readonly { windowMs: number; max: number }[] = IP_LIMITS) {
  const hits = new Map<string, number[]>()
  const longest = Math.max(...limits.map((l) => l.windowMs))
  return {
    /** Records the attempt; returns false when the key is over any limit (the attempt is then not counted). */
    allow(key: string, now = Date.now()): boolean {
      const kept = (hits.get(key) ?? []).filter((t) => now - t < longest)
      const over = limits.some((l) => kept.filter((t) => now - t < l.windowMs).length >= l.max)
      if (!over) kept.push(now)
      if (kept.length > 0) hits.set(key, kept)
      else hits.delete(key)
      if (hits.size > 10_000) {
        for (const [k, times] of hits) if (times.every((t) => now - t >= longest)) hits.delete(k)
      }
      return !over
    },
  }
}
