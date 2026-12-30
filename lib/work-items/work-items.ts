import { z } from 'zod'
import { dueState, isUuid, type DueState } from '@/lib/leads/admin-leads'
import { firstParam, matchesWords, pageParam, pickParam, type ListQuery, type RawParams } from '@/lib/admin-list/core'

/**
 * "Lời hứa & việc cần làm" (owner 31/12/2026). A lead has one "bước tiếp
 * theo"; this board holds every promise around it, and those not tied to a
 * lead yet. Pure and client-safe; the database rules are in policies/0056.
 */

export const WORK_PATH = '/admin/viec'

export const WORK_KINDS = ['promise', 'task', 'need', 'complaint'] as const
export type WorkKind = (typeof WORK_KINDS)[number]
export const WORK_KIND_LABEL: Record<WorkKind, string> = {
  promise: 'Lời hứa',
  task: 'Việc cần làm',
  need: 'Nhu cầu mới',
  complaint: 'Khiếu nại',
}

export type WorkStatus = 'open' | 'done' | 'cancelled'

export type WorkSource = 'manual' | 'pasted_chat' | 'zalo_group'
export const WORK_SOURCE_LABEL: Record<WorkSource, string> = { manual: 'Nhân viên ghi', pasted_chat: 'Dán chat', zalo_group: 'Nhóm Zalo' }

export type WorkItem = {
  id: string
  kind: WorkKind
  title: string
  quote: string
  /** The lead's name when linked and visible, else what staff typed. */
  customerName: string
  leadId: string
  source: WorkSource
  sourceLabel: string
  dueAt: string
  assignedTo: string
  status: WorkStatus
  resultNote: string
  closedAt: string
  closedBy: string
  createdAt: string
  createdBy: string
}

const str = (v: unknown) => (typeof v === 'string' ? v : '')

export function rowToWorkItem(row: Record<string, unknown>): WorkItem {
  const lead = (Array.isArray(row.lead) ? row.lead[0] : row.lead) as { full_name?: string } | null | undefined
  return {
    id: str(row.id),
    kind: pickParam(str(row.kind), WORK_KINDS) ?? 'task',
    title: str(row.title),
    quote: str(row.quote),
    customerName: str(lead?.full_name) || str(row.customer_name),
    leadId: str(row.submission_id),
    source: (str(row.source) || 'manual') as WorkSource,
    sourceLabel: str(row.source_label),
    dueAt: str(row.due_at),
    assignedTo: str(row.assigned_to),
    status: (str(row.status) || 'open') as WorkStatus,
    resultNote: str(row.result_note),
    closedAt: str(row.closed_at),
    closedBy: str(row.closed_by),
    createdAt: str(row.created_at),
    createdBy: str(row.created_by),
  }
}

/** What the form sends. A due time is required: something with no date is what gets forgotten. */
export const workItemInputSchema = z.object({
  kind: z.enum(WORK_KINDS, { error: 'Chọn loại việc.' }),
  title: z.string().trim().min(1, 'Ghi việc cần làm.').max(300, 'Việc cần làm tối đa 300 ký tự.'),
  quote: z.string().trim().max(2000, 'Câu gốc tối đa 2.000 ký tự.').default(''),
  customerName: z.string().trim().max(200, 'Tên khách tối đa 200 ký tự.').default(''),
  sourceLabel: z.string().trim().max(120, 'Nơi hứa tối đa 120 ký tự.').default(''),
  dueAt: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Chọn hạn xử lý.'),
  /** '' = chưa giao. */
  assignedTo: z.string().refine((v) => v === '' || isUuid(v), 'Người phụ trách không hợp lệ.'),
  leadId: z.string().refine((v) => v === '' || isUuid(v), 'Mã yêu cầu tư vấn không hợp lệ.').default(''),
})
export type WorkItemInput = z.input<typeof workItemInputSchema>

/** Same clock rules as a lead's next step; closed rows are never overdue. */
export const workDue = (item: Pick<WorkItem, 'dueAt' | 'status'>, now: Date): DueState =>
  item.status === 'open' ? dueState({ nextActionDueAt: item.dueAt, stage: 'new', isSpam: false }, now) : 'none'

/** Open rows: the oldest deadline first, rows with no date last. Closed rows: the newest first. */
export function sortWorkItems(items: WorkItem[]): WorkItem[] {
  return [...items].sort((a, b) => {
    if ((a.status === 'open') !== (b.status === 'open')) return a.status === 'open' ? -1 : 1
    if (a.status !== 'open') return b.closedAt.localeCompare(a.closedAt)
    if (a.dueAt && b.dueAt) return Date.parse(a.dueAt) - Date.parse(b.dueAt)
    if (a.dueAt || b.dueAt) return a.dueAt ? -1 : 1
    return a.createdAt.localeCompare(b.createdAt)
  })
}

export const WORK_STATUS_FILTERS = ['xong', 'bo'] as const
export const WORK_DUE_FILTERS = ['qua-han', 'hom-nay'] as const

export type WorkFilters = {
  q: string
  /** '' = still open. */
  status: (typeof WORK_STATUS_FILTERS)[number] | ''
  due: (typeof WORK_DUE_FILTERS)[number] | ''
  kind: WorkKind | ''
  /** '' = everyone, 'me', 'none' or a user id. */
  assignee: string
  page: number
}

export function parseWorkFilters(params: RawParams): WorkFilters {
  const assignee = firstParam(params.phu_trach)
  return {
    q: firstParam(params.q).slice(0, 80),
    status: pickParam(firstParam(params.tt), WORK_STATUS_FILTERS) ?? '',
    due: pickParam(firstParam(params.han), WORK_DUE_FILTERS) ?? '',
    kind: pickParam(firstParam(params.loai), WORK_KINDS) ?? '',
    assignee: assignee === 'me' || assignee === 'none' || isUuid(assignee) ? assignee : '',
    page: pageParam(params.trang),
  }
}

export const workQuery = (f: WorkFilters): ListQuery => ({
  q: f.q || undefined,
  tt: f.status || undefined,
  han: f.due || undefined,
  loai: f.kind || undefined,
  phu_trach: f.assignee || undefined,
  trang: f.page > 1 ? String(f.page) : undefined,
})

export function filterWorkItems(items: WorkItem[], f: Omit<WorkFilters, 'page'>, me: string, now: Date): WorkItem[] {
  const status: WorkStatus = f.status === 'xong' ? 'done' : f.status === 'bo' ? 'cancelled' : 'open'
  return items.filter((i) => {
    if (i.status !== status) return false
    if (f.kind && i.kind !== f.kind) return false
    if (f.assignee && i.assignedTo !== (f.assignee === 'me' ? me : f.assignee === 'none' ? '' : f.assignee)) return false
    if (f.due && workDue(i, now) !== (f.due === 'qua-han' ? 'overdue' : 'today')) return false
    return matchesWords([i.title, i.quote, i.customerName, i.sourceLabel], f.q)
  })
}

export function workStats(items: WorkItem[], me: string, now: Date) {
  const open = items.filter((i) => i.status === 'open')
  return {
    open: open.length,
    overdue: open.filter((i) => workDue(i, now) === 'overdue').length,
    today: open.filter((i) => workDue(i, now) === 'today').length,
    mine: open.filter((i) => i.assignedTo === me).length,
    unassigned: open.filter((i) => !i.assignedTo).length,
  }
}

/** Rows of each lead, open ones first. */
export function groupByLead(items: WorkItem[]): Record<string, WorkItem[]> {
  const out: Record<string, WorkItem[]> = {}
  for (const item of sortWorkItems(items)) if (item.leadId) (out[item.leadId] ??= []).push(item)
  return out
}
