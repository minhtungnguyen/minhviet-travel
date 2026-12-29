import { escapeTelegramHtml } from '@/lib/telegram'
import { aiErrorHint, aiErrorLabel, opensBreaker, type ClassifiedAiError } from '@/lib/ai-import/errors'

/**
 * Which AI Import faults ring "Nhóm Vận hành".
 * - Config faults that open the breaker: only when the breaker was closed
 *   before this job (the first trip), so ten queued jobs failing the same
 *   way send one message, not ten.
 * - System faults (storage, DB write, unknown): every time, they are rare and
 *   need a technician. A restart sweep ("restart") is expected noise and is
 *   not sent.
 * File/data/provider faults stay inside Admin: staff fix them themselves.
 *
 * Like a fuse box with a buzzer: the buzzer sounds once when the fuse trips,
 * not every time someone flips a switch in the dark room.
 */
export function aiImportAlertKind(error: ClassifiedAiError, breakerWasOpen: boolean): 'breaker' | 'system' | null {
  if (opensBreaker(error)) return breakerWasOpen ? null : 'breaker'
  if (error.category === 'system' && error.code !== 'restart') return 'system'
  return null
}

export function buildAiImportAlertTelegram(
  kind: 'breaker' | 'system',
  error: ClassifiedAiError,
  job: { id: string; fileNames: string[] },
  adminBaseUrl: string,
): string {
  const head =
    kind === 'breaker'
      ? '🛑 <b>[NHẬP BẰNG AI - CẦU DAO ĐÃ NGẮT]</b>\nMọi việc nhập mới đang tạm dừng cho tới khi người duyệt bấm "Kiểm tra kết nối".'
      : '⚠️ <b>[NHẬP BẰNG AI - LỖI HỆ THỐNG]</b>'
  const files = job.fileNames.slice(0, 3).map(escapeTelegramHtml).join(', ')
  const more = job.fileNames.length > 3 ? ` (+${job.fileNames.length - 3})` : ''
  return [
    head,
    `Loại lỗi: ${aiErrorLabel(error)} (<code>${escapeTelegramHtml(error.code)}</code>)`,
    `Chi tiết: ${escapeTelegramHtml(error.message.slice(0, 300))}`,
    error.code === 'usage_limit' || error.code === 'credit_low' ? `Cách xử lý: ${escapeTelegramHtml(aiErrorHint(error, true))}` : '',
    files ? `File: ${files}${more}` : '',
    `🔗 ${adminBaseUrl.replace(/\/$/, '')}/admin/nhap-ai/${job.id}`,
  ]
    .filter(Boolean)
    .join('\n')
}

/**
 * "Kiểm tra sau nhập" found that the saved tour differs from the approved
 * draft (owner 14/12/2026: ring Nhóm Vận hành). Usually a server whose
 * database is behind the code, or a merge into an older draft.
 */
export function buildVerifyMismatchTelegram(
  input: { jobId: string; tourId: string; tourName: string; published: boolean; mismatches: { field: string; expected: string; got: string }[]; kind?: 'tour' | 'hotel' | 'program' },
  adminBaseUrl: string,
): string {
  const base = adminBaseUrl.replace(/\/$/, '')
  const lines = input.mismatches
    .slice(0, 5)
    .map((m) => `• ${escapeTelegramHtml(m.field)}: duyệt ${escapeTelegramHtml(m.expected.slice(0, 80))}, đã lưu ${escapeTelegramHtml(m.got.slice(0, 80))}`)
  const more = input.mismatches.length > 5 ? `… và ${input.mismatches.length - 5} chỗ khác` : ''
  return [
    '🔎 <b>[NHẬP BẰNG AI - LỆCH SAU KHI NHẬP]</b>',
    `${input.kind === 'hotel' ? 'Khách sạn' : input.kind === 'program' ? 'Chương trình mẫu' : 'Tour'}: ${escapeTelegramHtml(input.tourName.slice(0, 120))}${input.published ? ' (ĐÃ ĐĂNG)' : ' (nháp)'}`,
    ...lines,
    more,
    input.kind === 'hotel' ? `🔗 Khách sạn: ${base}/admin/showroom/${input.tourId}` : input.kind === 'program' ? `🔗 Chương trình: ${base}/admin/tour-doan/${input.tourId}` : `🔗 Tour: ${base}/admin/tour-ghep/${input.tourId}`,
    `🔗 Bản nháp AI: ${base}/admin/nhap-ai/${input.jobId}`,
  ]
    .filter(Boolean)
    .join('\n')
}
