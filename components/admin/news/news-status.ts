import type { ContentLifecycleStatus } from '@/modules/content/domain/types'

export const NEWS_STATUS_STYLE: Record<ContentLifecycleStatus, { label: string; cls: string }> = {
  DRAFT: { label: 'Nháp', cls: 'bg-slate-100 text-slate-700' },
  IN_REVIEW: { label: 'Chờ duyệt', cls: 'bg-amber-100 text-amber-800' },
  APPROVED: { label: 'Đã duyệt', cls: 'bg-sky-100 text-sky-800' },
  SCHEDULED: { label: 'Hẹn giờ', cls: 'bg-sky-100 text-sky-800' },
  PUBLISHED: { label: 'Đã đăng', cls: 'bg-emerald-100 text-emerald-800' },
  ARCHIVED: { label: 'Lưu trữ', cls: 'bg-slate-100 text-slate-500' },
}
