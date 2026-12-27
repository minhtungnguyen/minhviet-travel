import { fold } from '@/lib/leads/admin-leads'
import type { Candidate, Need, Option, Suggestion } from '@/lib/sales-assistant/model'
import { findDates, findMoney } from '@/lib/sales-assistant/message'
import type { ReplyAnswer } from '@/lib/sales-assistant/prompt'

/** Sentences with a price or a date are dropped: those come from the product data only. The dot of "TP. Hồ Chí Minh" does not end a sentence. */
export function withoutNumbers(text: string): string {
  return text
    .split(/(?<=[.!?])(?<!\bTP\.)\s+|\n+/i)
    .filter((s) => findMoney(s).length === 0 && findDates(s).length === 0)
    .join(' ')
    .trim()
}

const EXTRA_OPTIONS = 3
const SAYS_NONE = /\b(?:chua|khong) (?:co|ban|mo ban)\b/

/** The customer must read that we do not sell the place they asked for, also when the AI forgot to say so. */
function openingOf(written: string, need: Pick<Need, 'destinations' | 'flightOnly'>, nothingFits: boolean): string {
  if (nothingFits && !SAYS_NONE.test(fold(written))) return `${written || 'Dạ em chào anh/chị.'} Hiện bên em chưa có sẵn sản phẩm ở ${need.destinations.join(', ')} ạ.`
  if (written) return written
  return need.flightOnly ? 'Dạ em chào anh/chị, em đã nhận yêu cầu vé máy bay của mình, em kiểm tra chuyến bay và giá vé rồi báo lại ngay ạ.' : 'Dạ em chào anh/chị, em gửi anh/chị thông tin tham khảo ạ.'
}

/**
 * The AI's choice joined to the products code found. A ref the AI invented is
 * ignored; a wrong date falls back to the first one of that product.
 */
export function buildSuggestion(answer: ReplyAnswer, found: { candidates: Candidate[]; nothingFits: boolean }, need: Pick<Need, 'dateFrom' | 'dateTo' | 'destinations' | 'flightOnly'>, closing: { note: string; signature: string }, pricedOn: string): Suggestion {
  const picks = answer.picks.filter((p, i, all) => found.candidates.some((c) => c.ref === p.ref) && all.findIndex((x) => x.ref === p.ref) === i).slice(0, 3)
  const firstInside = (c: Candidate) => (c.offers.find((o) => o.date && (!need.dateFrom || o.date >= need.dateFrom) && (!need.dateTo || o.date <= need.dateTo)) ?? c.offers[0])?.id ?? null
  const chosen = picks.map((p): Option => {
    const c = found.candidates.find((x) => x.ref === p.ref)!
    return { ...c, offerId: c.offers.some((o) => o.id === p.offerId) ? p.offerId : firstInside(c), reason: p.reason, pitch: withoutNumbers(p.pitch), selected: true }
  })
  const rest = found.candidates
    .filter((c) => !picks.some((p) => p.ref === c.ref))
    .slice(0, EXTRA_OPTIONS)
    .map((c): Option => ({ ...c, offerId: firstInside(c), reason: '', pitch: '', selected: false }))
  return {
    options: [...chosen, ...rest],
    opening: openingOf(withoutNumbers(answer.opening), need, found.nothingFits),
    closing: [withoutNumbers(answer.closing), closing.note, closing.signature].filter(Boolean).join('\n'),
    nothingFits: found.nothingFits,
    pricedOn,
  }
}
