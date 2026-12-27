/**
 * Error groups for AI Import (client-safe: no server imports).
 *
 * Why: "the Claude key was revoked" and "this file is not a tour programme"
 * used to look the same ("Lỗi"). Staff kept pressing "Chạy lại" on a
 * configuration fault and thought their file was wrong. Every error is now
 * classified WHERE IT IS THROWN (by SDK error class, not by guessing from the
 * message) into one of five groups, each with its own wording and its own
 * rule for who may run the job again.
 *
 * Storage: until migration 0051 adds error_category / error_code columns,
 * the group and code travel as a prefix inside ai_import_jobs.error:
 *   "[config:auth_invalid] Khóa Claude API không hợp lệ…"
 * encodeJobError / decodeJobError are the only places that know this format.
 */

export const AI_ERROR_CATEGORIES = ['config', 'provider', 'document', 'data', 'system'] as const
export type AiErrorCategory = (typeof AI_ERROR_CATEGORIES)[number]

export type AiErrorCode =
  // config: someone with server access must fix it; files are not the problem
  | 'key_missing'
  | 'auth_invalid'
  | 'model_not_allowed'
  | 'model_not_found'
  | 'credit_low'
  | 'usage_limit'
  | 'budget_exhausted'
  | 'switched_off'
  // provider: Claude is busy / unreachable; trying later usually works
  | 'rate_limited'
  | 'overloaded'
  | 'network'
  | 'timeout'
  | 'bad_output'
  | 'api_error'
  // document: the file itself cannot be read as asked
  | 'unreadable_file'
  | 'no_text'
  | 'too_long'
  | 'refused'
  | 'rejected_request'
  // data / system
  | 'invalid_data'
  | 'storage'
  | 'db_write'
  | 'restart'
  | 'request_invalid'
  | 'unknown'

export type ClassifiedAiError = { category: AiErrorCategory; code: AiErrorCode; message: string }

const PREFIX = /^\[(config|provider|document|data|system):([a-z_]+)\]\s*/

export function encodeJobError(error: ClassifiedAiError): string {
  return `[${error.category}:${error.code}] ${error.message}`.slice(0, 2000)
}

/** Rows written before this change have no prefix: they are shown as "system / unknown". */
export function decodeJobError(text: string | null | undefined): ClassifiedAiError | null {
  if (!text || !text.trim()) return null
  const match = PREFIX.exec(text)
  if (!match) return { category: 'system', code: 'unknown', message: text.trim() }
  return { category: match[1] as AiErrorCategory, code: match[2] as AiErrorCode, message: text.slice(match[0].length).trim() }
}

/**
 * Config faults that stop ALL new jobs until a person with ai_import.approve
 * presses "Kiểm tra kết nối". The monthly budget is a config fault too, but it
 * already has its own stop (budgetState) and lifts by itself next month; an AI
 * switched off in AI Hub has its own switch.
 */
export function opensBreaker(error: Pick<ClassifiedAiError, 'category' | 'code'> | null | undefined) {
  return Boolean(error && error.category === 'config' && error.code !== 'budget_exhausted' && error.code !== 'switched_off')
}

export const AI_ERROR_LABEL: Record<AiErrorCategory, string> = {
  config: 'Lỗi cấu hình',
  provider: 'Claude bận / mất kết nối',
  document: 'File chưa đọc được',
  data: 'Dữ liệu chưa hợp lệ',
  system: 'Lỗi hệ thống',
}

const SPENDING_CODES: readonly AiErrorCode[] = ['usage_limit', 'credit_low', 'budget_exhausted']

/** Group name for people; money faults get their own name, "Lỗi cấu hình" would send them to the wrong place. */
export function aiErrorLabel(error: Pick<ClassifiedAiError, 'category' | 'code'>): string {
  return SPENDING_CODES.includes(error.code) ? 'Hết hạn mức AI' : AI_ERROR_LABEL[error.category]
}

/** The message for a reached Console spend limit, with the reopening time (the API says it in UTC) in Vietnam time. */
export function usageLimitMessage(apiMessage: string): string {
  const match = /regain access on (\d{4}-\d{2}-\d{2})(?: at (\d{2}:\d{2}) UTC)?/i.exec(apiMessage)
  const at = match ? Date.parse(`${match[1]}T${match[2] ?? '00:00'}:00Z`) : NaN
  const base = 'Tài khoản Claude đã chạm hạn mức chi tiêu tháng đặt trong Claude Console.'
  if (Number.isNaN(at)) return base
  const [day, time] = new Date(at + 7 * 3600_000).toISOString().slice(0, 16).split('T')
  return `${base} Tự mở lại lúc ${time} ngày ${day.split('-').reverse().join('/')} (giờ Việt Nam).`
}

/** Reads the reopening time back from usageLimitMessage (ms); null = not known. */
export function usageLimitEndsAt(message: string): number | null {
  const match = /Tự mở lại lúc (\d{2}:\d{2}) ngày (\d{2})\/(\d{2})\/(\d{4})/.exec(message)
  return match ? Date.parse(`${match[4]}-${match[3]}-${match[2]}T${match[1]}:00+07:00`) : null
}

/** What the person should do next. `approver` = holds ai_import.approve (sees technical detail, never the key). */
export function aiErrorHint(error: ClassifiedAiError, approver: boolean): string {
  switch (error.category) {
    case 'config':
      if (error.code === 'budget_exhausted') return 'Đã dùng hết hạn mức AI tháng này. Việc mới mở lại đầu tháng sau, hoặc khi chủ dự án nâng hạn mức.'
      if (error.code === 'switched_off') return 'AI đang được tắt trong AI Hub, không phải lỗi file. Khi AI bật lại, bấm "Chạy lại".'
      if (error.code === 'usage_limit' || error.code === 'credit_low')
        return approver
          ? `Không phải lỗi file: không cần sửa hay tải lại file. Muốn dùng ngay: vào Claude Console (console.anthropic.com), ${error.code === 'usage_limit' ? 'mở workspace của web → Limits → nâng Spend limit' : 'mục Billing → nạp thêm tín dụng'}, rồi bấm "Kiểm tra kết nối" ở trang Nhập bằng AI. File đã lưu, lần này không bị tính phí.`
          : 'Hệ thống đọc bằng AI đang tạm dừng vì hết hạn mức chi phí, không phải do file của bạn. File đã được lưu và chưa bị tính phí; khi hệ thống bật lại, bấm "Chạy lại".'
      return approver
        ? 'Đây là lỗi cấu hình máy chủ, không phải lỗi file. Sửa theo hướng dẫn docs/ai-import/cai-khoa-claude-api.md trên VPS, rồi bấm "Kiểm tra kết nối" ở trang Nhập bằng AI. Lỗi này không bị tính phí.'
        : 'Hệ thống đọc bằng AI đang tạm dừng do cấu hình, không phải do file của bạn. Quản trị đã thấy cảnh báo. File đã được lưu và chưa bị tính phí; khi hệ thống bật lại, bấm "Chạy lại".'
    case 'provider':
      return 'Claude đang bận hoặc mạng chập chờn. Đợi vài phút rồi bấm "Chạy lại".'
    case 'document':
      return 'Nội dung file chưa đọc được như yêu cầu. Chạy lại thường cho kết quả giống hệt: hãy sửa file (tách nhỏ, lưu lại thành .docx/PDF có chữ) rồi tải lên lần mới.'
    case 'data':
      return 'Dữ liệu AI trả về chưa hợp lệ. Bấm "Chạy lại"; nếu vẫn lỗi, báo quản trị.'
    case 'system':
      if (error.code === 'restart') return 'Máy chủ khởi động lại khi AI đang đọc. Bấm "Chạy lại".'
      if (error.code === 'request_invalid')
        return 'Lỗi do phần mềm gửi yêu cầu sai khuôn cho Claude, không phải lỗi file. File đã lưu và lần này không bị tính phí. Báo quản trị để sửa phần mềm, sau đó bấm "Chạy lại".'
      return 'Lỗi hệ thống đã được ghi lại. Bấm "Chạy lại"; nếu vẫn lỗi, báo quản trị.'
  }
}

/**
 * Whether "Chạy lại" makes sense for this failed job. Who may press it is
 * still decided by the trigger (approvers any job, uploaders their own failed job).
 */
export function canRetryAfter(state: { breakerOpen: boolean; budgetExhausted: boolean }): boolean {
  // Any job (whatever its own error) waits while the whole system is stopped.
  return !state.breakerOpen && !state.budgetExhausted
}
