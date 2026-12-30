import { addWorkingDays } from '@/lib/pipelines/evaluate'

/**
 * "Việc của tôi": one place that gathers what is waiting for THIS person
 * across bài viết, Nhập bằng AI and khách hàng. Pure helpers; the server
 * loader (load-my-work.ts) reads the rows with the person's own session,
 * so RLS decides what they may see.
 *
 * Like the pigeon-hole with your name at the front desk: whatever lands
 * there is yours to handle today.
 */

export type MyWorkGroupKey = 'review' | 'publish' | 'returned' | 'ai_import' | 'promises' | 'leads_due' | 'leads_new' | 'leads_unassigned'

export type MyWorkItem = {
  id: string
  title: string
  href: string
  dueAt: string | null
  overdue: boolean
  note?: string
}

export type MyWorkGroup = {
  key: MyWorkGroupKey
  label: string
  /** Where "Xem tất cả" goes. */
  href: string
  items: MyWorkItem[]
  total: number
  overdue: number
}

export const MY_WORK_LABELS: Record<MyWorkGroupKey, string> = {
  review: 'Bài chờ bạn duyệt',
  publish: 'Bài đã duyệt, chờ đăng',
  returned: 'Bài của bạn bị trả lại',
  ai_import: 'Nhập bằng AI chờ duyệt',
  promises: 'Lời hứa, việc đến hạn',
  leads_due: 'Khách đến hạn chăm sóc',
  leads_new: 'Khách mới chưa liên hệ',
  leads_unassigned: 'Khách mới chưa giao',
}

/** Owner's CRM rule (08/12/2026): call a new lead within 30 minutes. */
export const LEAD_FIRST_CONTACT_MINUTES = 30
/** Items shown per group; the rest behind "Xem tất cả". */
export const MY_WORK_GROUP_LIMIT = 5

/** Deadline of a step that may take `days` working days from `enteredAt`. */
export function stepDue(enteredAt: string | null | undefined, days = 1): string | null {
  if (!enteredAt) return null
  const d = new Date(enteredAt)
  return Number.isNaN(d.getTime()) ? null : addWorkingDays(d, days).toISOString()
}

export function isOverdue(dueAt: string | null | undefined, now: Date): boolean {
  if (!dueAt) return false
  const t = new Date(dueAt).getTime()
  return !Number.isNaN(t) && t < now.getTime()
}

/** Overdue first, then nearest deadline, then no deadline. */
export function sortWork(items: MyWorkItem[]): MyWorkItem[] {
  return [...items].sort((a, b) => {
    if (a.overdue !== b.overdue) return a.overdue ? -1 : 1
    if (a.dueAt && b.dueAt) return a.dueAt.localeCompare(b.dueAt)
    if (a.dueAt) return -1
    if (b.dueAt) return 1
    return a.title.localeCompare(b.title, 'vi')
  })
}

export function buildGroup(key: MyWorkGroupKey, href: string, items: MyWorkItem[], limit = MY_WORK_GROUP_LIMIT): MyWorkGroup | null {
  if (items.length === 0) return null
  const sorted = sortWork(items)
  return { key, label: MY_WORK_LABELS[key], href, items: sorted.slice(0, limit), total: items.length, overdue: items.filter((i) => i.overdue).length }
}

/** A new, assigned, never-contacted lead older than 30 minutes. Its "deadline" is created + 30 min. */
export function firstContactDue(createdAt: string): string | null {
  const t = new Date(createdAt).getTime()
  return Number.isNaN(t) ? null : new Date(t + LEAD_FIRST_CONTACT_MINUTES * 60_000).toISOString()
}

/** End of the current Vietnam day, for "đến hạn hôm nay". */
export function endOfVnDay(now: Date): Date {
  const vn = new Date(now.getTime() + 7 * 3600_000)
  vn.setUTCHours(23, 59, 59, 999)
  return new Date(vn.getTime() - 7 * 3600_000)
}
