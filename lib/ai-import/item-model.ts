import type { VerifyResult } from '@/lib/ai-import/group-tours/verify'
import type { WriteMode } from '@/lib/ai-import/group-tours/decide'

/**
 * One decision per tour of an AI job (ai_import_items, migration 0051) and the
 * step log (ai_import_events). Client-safe shapes: no server imports.
 */

export const AI_ITEM_STATUSES = ['importing', 'imported', 'failed', 'rejected'] as const
export type AiItemStatus = (typeof AI_ITEM_STATUSES)[number]

export const AI_ITEM_STATUS_LABEL: Record<AiItemStatus, string> = {
  importing: 'Đang nhập',
  imported: 'Đã nhập',
  failed: 'Nhập lỗi',
  rejected: 'Đã từ chối',
}

export type AiImportItem = {
  id: string
  index: number
  tourName: string
  status: AiItemStatus
  writeMode: WriteMode | 'fill_existing' | null
  targetTourId: string | null
  /** Hotel jobs (migration 0055): the hotel written or filled. */
  targetShowroomItemId: string | null
  /** Tour thiết kế riêng jobs (migration 0079): the programme created. */
  targetProgramId: string | null
  /** Tour học sinh jobs (migration 0081): the programme created. */
  targetStudentProgramId: string | null
  publishRequested: boolean
  published: boolean
  acceptedIncomplete: boolean
  missingItems: string[]
  verifyStatus: 'ok' | 'mismatch' | null
  verification: VerifyResult | null
  note: string
  error: string
  reviewedBy: string
  reviewedAt: string
  updatedAt: string
}

/** Before migration 0081 / 0079 / 0055 the programme / hotel column does not exist: lists fall back to these. */
export const AI_ITEM_COLUMNS_R2 =
  'id, item_index, tour_name, status, write_mode, target_tour_id, publish_requested, published, accepted_incomplete, missing_items, verify_status, verification, note, error, reviewed_by, reviewed_at, updated_at'
export const AI_ITEM_COLUMNS_HOTELS = AI_ITEM_COLUMNS_R2.replace('target_tour_id', 'target_tour_id, target_showroom_item_id')
export const AI_ITEM_COLUMNS_PROGRAMS = AI_ITEM_COLUMNS_R2.replace('target_tour_id', 'target_tour_id, target_showroom_item_id, target_program_id')
export const AI_ITEM_COLUMNS = AI_ITEM_COLUMNS_PROGRAMS.replace('target_program_id', 'target_program_id, target_student_program_id')

const s = (v: unknown) => (typeof v === 'string' ? v : '')

export function rowToItem(r: Record<string, unknown>): AiImportItem | null {
  const status = r.status as AiItemStatus
  if (!AI_ITEM_STATUSES.includes(status)) return null
  return {
    id: s(r.id),
    index: typeof r.item_index === 'number' ? r.item_index : Number(r.item_index),
    tourName: s(r.tour_name),
    status,
    writeMode: (s(r.write_mode) || null) as WriteMode | 'fill_existing' | null,
    targetTourId: s(r.target_tour_id) || null,
    targetShowroomItemId: s(r.target_showroom_item_id) || null,
    targetProgramId: s(r.target_program_id) || null,
    targetStudentProgramId: s(r.target_student_program_id) || null,
    publishRequested: r.publish_requested === true,
    published: r.published === true,
    acceptedIncomplete: r.accepted_incomplete === true,
    missingItems: Array.isArray(r.missing_items) ? (r.missing_items as unknown[]).map(String) : [],
    verifyStatus: r.verify_status === 'ok' || r.verify_status === 'mismatch' ? r.verify_status : null,
    verification: r.verification && typeof r.verification === 'object' ? (r.verification as VerifyResult) : null,
    note: s(r.note),
    error: s(r.error),
    reviewedBy: s(r.reviewed_by),
    reviewedAt: s(r.reviewed_at),
    updatedAt: s(r.updated_at),
  }
}

export const AI_EVENT_STEPS = ['upload', 'read', 'checks', 'review', 'rerun', 'import', 'accept_incomplete', 'publish', 'reject', 'verify', 'close'] as const
export type AiEventStep = (typeof AI_EVENT_STEPS)[number]
export type AiEventOutcome = 'ok' | 'warning' | 'failed'

export const AI_EVENT_STEP_LABEL: Record<AiEventStep, string> = {
  upload: 'Tải file lên',
  read: 'AI đọc file',
  checks: 'Máy kiểm tra',
  review: 'Lưu & tính lại',
  rerun: 'Cho AI đọc lại',
  import: 'Nhập bản nháp',
  accept_incomplete: 'Chấp nhận thiếu',
  publish: 'Đăng lên web',
  reject: 'Từ chối',
  verify: 'Kiểm tra sau nhập',
  close: 'Đóng việc nhập',
}

export type AiImportEvent = {
  id: number
  itemIndex: number | null
  step: AiEventStep
  outcome: AiEventOutcome
  detail: Record<string, unknown>
  costUsd: number | null
  actorId: string
  createdAt: string
}

export const AI_EVENT_COLUMNS = 'id, item_index, step, outcome, detail, cost_usd, actor_id, created_at'

export function rowToEvent(r: Record<string, unknown>): AiImportEvent | null {
  const step = r.step as AiEventStep
  if (!AI_EVENT_STEPS.includes(step)) return null
  const outcome = r.outcome === 'warning' || r.outcome === 'failed' ? r.outcome : 'ok'
  return {
    id: Number(r.id),
    itemIndex: typeof r.item_index === 'number' ? r.item_index : null,
    step,
    outcome,
    detail: r.detail && typeof r.detail === 'object' ? (r.detail as Record<string, unknown>) : {},
    costUsd: r.cost_usd === null || r.cost_usd === undefined ? null : Number(r.cost_usd),
    actorId: s(r.actor_id),
    createdAt: s(r.created_at),
  }
}

/** One short Vietnamese line for the log (only known keys are shown). */
export function describeEvent(e: AiImportEvent): string {
  const d = e.detail
  const parts: string[] = []
  if (typeof d.files === 'number') parts.push(`${d.files} file`)
  if (typeof d.tours === 'number') parts.push(`${d.tours} tour`)
  if (typeof d.hotels === 'number') parts.push(`${d.hotels} khách sạn`)
  if (typeof d.programs === 'number') parts.push(`${d.programs} chương trình`)
  if (typeof d.red === 'number' || typeof d.yellow === 'number') parts.push(`${Number(d.red ?? 0)} cờ đỏ, ${Number(d.yellow ?? 0)} cờ vàng`)
  if (typeof d.mode === 'string') parts.push(String(d.mode))
  if (typeof d.missing === 'number' && d.missing > 0) parts.push(`thiếu ${d.missing} mục`)
  if (typeof d.mismatches === 'number') parts.push(d.mismatches ? `${d.mismatches} chỗ lệch` : 'khớp')
  if (typeof d.reason === 'string' && d.reason) parts.push(`"${d.reason.slice(0, 120)}"`)
  if (typeof d.error === 'string' && d.error) parts.push(d.error.slice(0, 160))
  if (e.costUsd) parts.push(`${e.costUsd.toFixed(3)} USD`)
  return parts.join(' · ')
}

/** 42P01 / PGRST205: migration 0051 not applied yet. */
export function isMissingR2Table(error: { code?: string; message?: string } | null | undefined) {
  return Boolean(error && (error.code === '42P01' || error.code === 'PGRST205' || /ai_import_(items|events)/.test(error.message ?? '')))
}
