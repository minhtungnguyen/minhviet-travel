import type { PipelineHistoryEntry } from '@/lib/pipelines/types'

/**
 * audit_logs action → what the history line says. Only these actions are
 * shown on a Pipeline card (ordinary "saved" rows would drown the steps).
 */
export const CONTENT_HISTORY_ACTIONS: Record<string, string> = {
  'content.article.created': 'Tạo bài',
  'content.article.in_review': 'Gửi duyệt',
  'content.article.returned': 'Trả lại người viết',
  'content.article.approved': 'Duyệt',
  'content.article.scheduled': 'Hẹn giờ đăng',
  'content.article.published': 'Đăng lên website',
  'content.article.draft': 'Đưa về nháp',
  'content.article.archived': 'Lưu trữ',
}

export const AI_IMPORT_HISTORY_ACTIONS: Record<string, string> = {
  'ai_import.created': 'Tải file lên',
  'ai_import.rerun': 'Chạy lại',
  'ai_import.rejected': 'Từ chối',
  'ai_import.imported': 'Nhập thành tour nháp',
  'ai_import.tour_imported': 'Nhập một tour',
  'ai_import.tour_rejected': 'Từ chối một tour',
  'ai_import.accept_incomplete': 'Chấp nhận thiếu, nhập và đăng',
}

export type HistoryRow = { action: string; createdAt: string; actorUserId: string | null; reason: string | null }

/** Newest first, labelled, with the actor's name (or "Hệ thống"). Unknown actions are dropped. */
export function toHistoryEntries(rows: HistoryRow[], labels: Record<string, string>, names: Map<string, string>): PipelineHistoryEntry[] {
  return rows
    .filter((r) => labels[r.action])
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((r) => ({
      at: r.createdAt,
      who: r.actorUserId ? names.get(r.actorUserId) ?? 'Nhân viên' : 'Hệ thống',
      what: labels[r.action],
      ...(r.reason?.trim() ? { reason: r.reason.trim() } : {}),
    }))
}

/** When the item last entered `action` (e.g. the latest "Gửi duyệt"), for the step deadline. */
export function lastAt(rows: HistoryRow[], action: string): string | null {
  let latest: string | null = null
  for (const r of rows) if (r.action === action && (!latest || r.createdAt > latest)) latest = r.createdAt
  return latest
}
