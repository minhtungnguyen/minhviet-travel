import { escapeTelegramHtml } from '@/lib/telegram'
import { AI_ERROR_LABEL, opensBreaker, type ClassifiedAiError } from '@/lib/ai-import/errors'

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
    `Loại lỗi: ${AI_ERROR_LABEL[error.category]} (<code>${escapeTelegramHtml(error.code)}</code>)`,
    `Chi tiết: ${escapeTelegramHtml(error.message.slice(0, 300))}`,
    files ? `File: ${files}${more}` : '',
    `🔗 ${adminBaseUrl.replace(/\/$/, '')}/admin/nhap-ai/${job.id}`,
  ]
    .filter(Boolean)
    .join('\n')
}
