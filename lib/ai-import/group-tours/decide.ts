import { flagKind, isTickable, type ExistingTourRef, type ImportFlag } from '@/lib/ai-import/group-tours/checks'
import { flagKey } from '@/lib/ai-import/job-model'
import { missingItems, tourCompleteness } from '@/lib/group-tours/completeness'
import type { ImportTour } from '@/lib/group-tours/import-format'

/**
 * What may be done with ONE tour of an AI draft (AI Import R2, owner 14/12/2026).
 * Pure: the review page shows it, and the server action runs it again before
 * writing anything (never trusted from the page).
 *
 *   "Nhập thành tour nháp": no leak, every wrong/check flag ticked.
 *   "Nhập và đăng" / "Chấp nhận thiếu, nhập và đăng": the same, plus nothing
 *     that may be wrong (ticks do not count, it must be fixed), and the tour
 *     is not a copy of a tour already on the website (that one only gets a
 *     draft beside it). Missing parts are listed and signed for.
 *
 * Like a warehouse: a draft is goods put on the shelf for checking; publishing
 * is putting them in the shop window, so only the manager signs for a box
 * that arrived incomplete, and nobody signs for a broken seal.
 */

export type WriteMode = 'create_draft' | 'update_draft' | 'draft_beside_published'

export type TourGate = {
  index: number
  leaks: ImportFlag[]
  /** Tickable flags not ticked yet (saved ticks only). */
  openTicks: ImportFlag[]
  /** Red "may be wrong" flags: ticked is fine for a draft, not for publishing. */
  wrong: ImportFlag[]
  /** What the supplier file lacks (flags + "Đủ thông tin chưa?" items), as short lines. */
  missing: string[]
  writeMode: WriteMode
  match: ExistingTourRef | null
  draft: { ok: true } | { ok: false; reason: string }
  publish: { ok: true } | { ok: false; reason: string }
}

/** Flags of this tour plus the file-level ones (e.g. "file là ảnh"). */
export function flagsForTour(flags: ImportFlag[], index: number) {
  return flags.filter((f) => f.tour === index || f.tour === null)
}

export function writeModeFor(match: ExistingTourRef | null): WriteMode {
  if (!match) return 'create_draft'
  return match.status === 'DRAFT' ? 'update_draft' : 'draft_beside_published'
}

export const WRITE_MODE_LABEL: Record<WriteMode | 'fill_existing', string> = {
  create_draft: 'tạo bản nháp mới',
  fill_existing: 'điền vào khách sạn có sẵn',
  update_draft: 'cập nhật bản nháp cùng mã',
  draft_beside_published: 'tạo bản nháp mới bên cạnh tour đang hiển thị (tour đó không bị sửa)',
}

export function tourGate(input: {
  index: number
  flags: ImportFlag[]
  acknowledged: Iterable<string>
  /** The tour after the import schema; null = it does not fit yet. */
  tour: ImportTour | null
  match: ExistingTourRef | null
  today: string
}): TourGate {
  const ticked = new Set(input.acknowledged)
  const mine = flagsForTour(input.flags, input.index)
  const leaks = mine.filter((f) => flagKind(f) === 'leak')
  const openTicks = mine.filter((f) => isTickable(f) && !ticked.has(flagKey(f)))
  const wrong = mine.filter((f) => flagKind(f) === 'wrong')
  const missingFlags = mine.filter((f) => flagKind(f) === 'missing').map((f) => `${f.field}: ${f.message}`)
  const missingParts = input.tour ? missingItems(tourCompleteness(input.tour, input.today)).filter((m) => m.key !== 'photos').map((m) => (m.hint ? `${m.label} (${m.hint})` : m.label)) : []
  const missing = [...new Set([...missingParts, ...missingFlags])].slice(0, 60)
  const writeMode = writeModeFor(input.match)

  let draft: TourGate['draft'] = { ok: true }
  if (!input.tour) draft = { ok: false, reason: 'Tour chưa đúng khuôn (xem cờ đỏ): sửa rồi bấm "Lưu & tính lại".' }
  else if (leaks.length) draft = { ok: false, reason: `Còn ${leaks.length} chỗ lộ thông tin nhà cung cấp hoặc chữ nội bộ: phải sửa, không đánh dấu bỏ qua được.` }
  else if (openTicks.length) draft = { ok: false, reason: `Còn ${openTicks.length} cờ chưa đánh dấu "đã đối chiếu" (nhớ bấm "Lưu & tính lại").` }

  let publish: TourGate['publish'] = draft
  if (draft.ok) {
    if (wrong.length) publish = { ok: false, reason: `Còn ${wrong.length} chỗ có thể sai giá/ngày: muốn đăng ngay thì phải sửa cho khớp file, đánh dấu đã đối chiếu chỉ đủ để nhập nháp.` }
    else if (writeMode === 'draft_beside_published') publish = { ok: false, reason: 'Tour này trùng một tour đang hiển thị: chỉ nhập bản nháp bên cạnh để so sánh, không đăng thêm bản thứ hai.' }
    else if (writeMode === 'update_draft') publish = { ok: false, reason: 'Tour này cập nhật một bản nháp cũ (ngày khởi hành được gộp với ngày cũ): nhập nháp rồi xem lại toàn bộ ngày trước khi đăng.' }
  }
  return { index: input.index, leaks, openTicks, wrong, missing, writeMode, match: input.match, draft, publish }
}
