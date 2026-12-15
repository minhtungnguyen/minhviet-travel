import { flagKind, isTickable } from '@/lib/ai-import/group-tours/checks'
import { flagKey } from '@/lib/ai-import/job-model'
import type { HotelFlag, HotelRawItem } from '@/lib/ai-import/hotels/checks'

/**
 * What may be done with ONE hotel of an AI draft (pure; the review page shows
 * it and the server action runs it again before writing).
 *
 *   - Only boxes the reviewer keeps are written. A box with a leak (money,
 *     phone, agent name...) blocks the import while it is kept: fix it in the
 *     JSON or untick the box. Flags of an unticked box no longer count.
 *   - Every "may be wrong / look at it" flag of the kept boxes (and of the
 *     whole file) is ticked "đã đối chiếu" first.
 *   - A new hotel needs a web area; filling an existing hotel needs at least
 *     one box chosen.
 *   - Never published here (owner 15/12/2026): photos and "Đăng" stay in
 *     Admin → Khách sạn.
 */

export type HotelDecision = {
  mode: 'create_draft' | 'fill_existing'
  /** Boxes to write (field keys, lib/ai-import/hotels/fields.ts). */
  keys: string[]
  /** fill_existing: the hotel to fill. */
  targetId?: string | null
  /** create_draft: web area. */
  areaId?: string | null
}

export type HotelGate = {
  index: number
  leaks: HotelFlag[]
  openTicks: HotelFlag[]
  missing: string[]
  ok: boolean
  reason: string
}

export function flagsForHotel(flags: HotelFlag[], index: number) {
  return flags.filter((f) => f.tour === index || f.tour === null)
}

/** Does this flag still matter with the chosen boxes? (No key = about the whole hotel / file.) */
const counts = (flag: HotelFlag, keys: Set<string>) => !flag.key || keys.has(flag.key) || (flag.key === 'policies.checkIn' && keys.has('policies.checkOut'))

export function hotelGate(input: { index: number; flags: HotelFlag[]; acknowledged: Iterable<string>; item: HotelRawItem | null; decision: HotelDecision }): HotelGate {
  const keys = new Set(input.decision.keys)
  // A new hotel always gets the AI's name (and needs a summary): their flags always count.
  if (input.decision.mode === 'create_draft') keys.add('name')
  const ticked = new Set(input.acknowledged)
  const mine = flagsForHotel(input.flags, input.index).filter((f) => counts(f, keys))
  const leaks = mine.filter((f) => flagKind(f) === 'leak')
  const openTicks = mine.filter((f) => isTickable(f) && !ticked.has(flagKey(f)))
  const missing = mine.filter((f) => flagKind(f) === 'missing').map((f) => `${f.field}: ${f.message}`)
  const base = { index: input.index, leaks, openTicks, missing }
  if (!input.item) return { ...base, ok: false, reason: 'Không có khách sạn này trong bản nháp.' }
  if (input.decision.mode === 'fill_existing' && !input.decision.targetId) return { ...base, ok: false, reason: 'Chọn khách sạn có sẵn để điền.' }
  if (input.decision.mode === 'create_draft' && !input.decision.areaId) return { ...base, ok: false, reason: 'Chọn vùng trên web cho khách sạn mới.' }
  if (input.decision.keys.length === 0) return { ...base, ok: false, reason: 'Chưa chọn ô nào để ghi.' }
  if (leaks.length) return { ...base, ok: false, reason: `Còn ${leaks.length} chỗ lộ giá / liên hệ / tên đại lý trong các ô đang chọn: sửa, hoặc bỏ tích ô đó.` }
  if (openTicks.length) return { ...base, ok: false, reason: `Còn ${openTicks.length} cờ chưa đánh dấu "đã đối chiếu" (nhớ bấm "Lưu & tính lại").` }
  return { ...base, ok: true, reason: '' }
}
