import type { Candidate, Need, Option, Suggestion } from '@/lib/sales-assistant/model'
import { findDates, findMoney } from '@/lib/sales-assistant/message'
import type { ReplyAnswer } from '@/lib/sales-assistant/prompt'

/** Sentences with a price or a date are dropped: those come from the product data only. */
export function withoutNumbers(text: string): string {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .filter((s) => findMoney(s).length === 0 && findDates(s).length === 0)
    .join(' ')
    .trim()
}

const EXTRA_OPTIONS = 3

/**
 * The AI's choice joined to the products code found. A ref the AI invented is
 * ignored; a wrong date falls back to the first one of that product.
 */
export function buildSuggestion(answer: ReplyAnswer, found: { candidates: Candidate[]; nothingFits: boolean }, need: Pick<Need, 'dateFrom' | 'dateTo'>, closing: { note: string; signature: string }, pricedOn: string): Suggestion {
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
    opening: withoutNumbers(answer.opening) || 'Dạ em chào anh/chị, em gửi anh/chị thông tin tham khảo ạ.',
    closing: [withoutNumbers(answer.closing), closing.note, closing.signature].filter(Boolean).join('\n'),
    nothingFits: found.nothingFits,
    pricedOn,
  }
}
