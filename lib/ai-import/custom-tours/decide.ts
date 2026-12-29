import { flagKind, isTickable } from '@/lib/ai-import/group-tours/checks'
import { flagKey } from '@/lib/ai-import/job-model'
import type { ProgramFlag } from '@/lib/ai-import/custom-tours/checks'

/**
 * May this programme become a draft in Tour đoàn thiết kế riêng? (pure; the
 * page shows it, the server action runs it again on fresh checks.)
 * Leaks and boxes Admin would refuse must be fixed; the rest is ticked "đã đối
 * chiếu". Publishing never happens here (owner 29/12/2026).
 */
export type ProgramGate = { leaks: number; toFill: number; openTicks: number; ok: boolean; reason: string }

export const flagsForProgram = (flags: ProgramFlag[], index: number) => flags.filter((f) => f.tour === index || f.tour === null)

export function programGate(flags: ProgramFlag[], index: number, acknowledged: Iterable<string>): ProgramGate {
  const ticked = new Set(acknowledged)
  const mine = flagsForProgram(flags, index)
  const leaks = mine.filter((f) => flagKind(f) === 'leak').length
  const toFill = mine.filter((f) => flagKind(f) === 'missing').length
  const openTicks = mine.filter((f) => isTickable(f) && !ticked.has(flagKey(f))).length
  const reason = [
    leaks ? `sửa ${leaks} chỗ lộ thông tin (giá, tên khách, tên đối tác, ngày đi)` : '',
    toFill ? `điền hoặc rút gọn ${toFill} ô` : '',
    openTicks ? `đánh dấu "đã đối chiếu" ${openTicks} mục cần xem` : '',
  ].filter(Boolean)
  return { leaks, toFill, openTicks, ok: reason.length === 0, reason: reason.length ? `Còn phải ${reason.join('; ')}.` : '' }
}
