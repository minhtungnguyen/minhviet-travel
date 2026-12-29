/** Upload limits of AI Import, shared by the form and the server (client-safe). */
export const AI_IMPORT_MAX_FILES = 5
/** Tour thiết kế riêng: one programme per file, sent one after another. */
export const AI_IMPORT_MAX_BATCH = 10
export const AI_IMPORT_MAX_FILE_MB = 20
export const AI_IMPORT_MAX_TOTAL_MB = 24

const mb = (bytes: number) => (bytes / 1024 / 1024).toLocaleString('vi-VN', { maximumFractionDigits: 1 })

/** Why these files cannot be sent, in words for the uploader; null = fine. */
export function uploadSizeProblem(files: { name: string; size: number }[]): string | null {
  const big = files.find((f) => f.size > AI_IMPORT_MAX_FILE_MB * 1024 * 1024)
  if (big) return `File "${big.name}" nặng ${mb(big.size)} MB, vượt mức ${AI_IMPORT_MAX_FILE_MB} MB mỗi file. Hãy nén ảnh trong file rồi gửi lại.`
  const total = files.reduce((sum, f) => sum + f.size, 0)
  if (total > AI_IMPORT_MAX_TOTAL_MB * 1024 * 1024) return `Các file cộng lại nặng ${mb(total)} MB, vượt mức ${AI_IMPORT_MAX_TOTAL_MB} MB mỗi lần gửi. Hãy nén ảnh trong file hoặc bớt file.`
  return null
}
