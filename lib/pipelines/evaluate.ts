import { permissionLabel } from '@/lib/admin/permission-catalog'
import type {
  PipelineAction,
  PipelineActionView,
  PipelineDefinition,
  PipelineHistoryEntry,
  PipelineStep,
  PipelineView,
} from '@/lib/pipelines/types'

/**
 * Pure rules of a pipeline: who may press what, reason checks, deadlines.
 * Used by the services (to refuse before writing) and by the pages (to
 * show locked buttons with a reason). No Supabase import → unit-testable.
 */

/** Quản trị viên: also the company's top leaders, so they may approve their own work (owner, 14/12/2026). */
export const SELF_APPROVAL_EXEMPT_ROLES = ['SUPER_ADMIN', 'ADMIN'] as const

export const REASON_MIN = 5
export const REASON_MAX = 500

export const SELF_APPROVAL_MESSAGE = 'Không tự duyệt bài của mình. Nhờ một Biên tập viên khác hoặc Quản trị viên duyệt.'
export const REASON_MESSAGE = `Cần ghi lý do (ít nhất ${REASON_MIN} ký tự) để người nhận biết phải sửa gì.`

export type PipelineActor = {
  userId: string
  roles: readonly string[]
  permissions: ReadonlySet<string> | readonly string[]
}

export type PipelineItemContext = {
  /** User who created the item (content_articles.created_by, ai_import_jobs.created_by). */
  createdBy?: string | null
}

function holds(actor: PipelineActor, key: string): boolean {
  return actor.permissions instanceof Set ? actor.permissions.has(key) : (actor.permissions as readonly string[]).includes(key)
}

export function isSelfApprovalExempt(actor: PipelineActor): boolean {
  return actor.roles.some((r) => (SELF_APPROVAL_EXEMPT_ROLES as readonly string[]).includes(r))
}

/** True when this person would be approving their own work and is not a Quản trị viên. */
export function selfApprovalBlocked(actor: PipelineActor, item: PipelineItemContext): boolean {
  return Boolean(item.createdBy) && item.createdBy === actor.userId && !isSelfApprovalExempt(actor)
}

export function findStep(def: PipelineDefinition, key: string): PipelineStep | undefined {
  return def.steps.find((s) => s.key === key)
}

export function findAction(def: PipelineDefinition, key: string): PipelineAction | undefined {
  return def.actions.find((a) => a.key === key)
}

/** Why `actor` may not take `action` on an item at `stepKey`, or null when allowed. Reason text is checked separately. */
export function blockReason(action: PipelineAction, stepKey: string, actor: PipelineActor, item: PipelineItemContext): string | null {
  if (!action.from.includes(stepKey)) return 'Không áp dụng ở bước này.'
  if (!action.permissions.some((p) => holds(actor, p))) {
    return `Cần quyền: ${action.permissions.map(permissionLabel).join(' hoặc ')}.`
  }
  if (action.noSelfApproval && selfApprovalBlocked(actor, item)) return SELF_APPROVAL_MESSAGE
  return null
}

/** Trimmed reason, or an error message when the action needs one and it is missing / too long. */
export function checkReason(action: PipelineAction, reason: string | null | undefined): { ok: true; reason: string } | { ok: false; message: string } {
  const text = (reason ?? '').replace(/\s+/g, ' ').trim()
  if (text.length > REASON_MAX) return { ok: false, message: `Lý do tối đa ${REASON_MAX} ký tự.` }
  if (action.reasonRequired && text.length < REASON_MIN) return { ok: false, message: REASON_MESSAGE }
  return { ok: true, reason: text }
}

/** Actions that start at this step, each marked allowed / locked for this person. */
export function actionsFor(def: PipelineDefinition, stepKey: string, actor: PipelineActor, item: PipelineItemContext): PipelineActionView[] {
  return def.actions
    .filter((a) => a.from.includes(stepKey))
    .map((a) => {
      const why = blockReason(a, stepKey, actor, item)
      return { key: a.key, label: a.label, allowed: why === null, reasonRequired: Boolean(a.reasonRequired), ...(why ? { why } : {}) }
    })
}

const VN_OFFSET_MS = 7 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

/**
 * `days` working days after `from`, Vietnam time, keeping the clock time.
 * Working days = Monday–Saturday (owner, CRM 08/12/2026: 8:00–17:30 T2–T7),
 * so Saturday 16:00 + 1 → Monday 16:00 and Friday 16:00 + 1 → Saturday 16:00.
 */
export function addWorkingDays(from: Date, days: number): Date {
  let vn = new Date(from.getTime() + VN_OFFSET_MS)
  let left = days
  while (left > 0) {
    vn = new Date(vn.getTime() + DAY_MS)
    const dow = vn.getUTCDay()
    if (dow !== 0) left -= 1
  }
  return new Date(vn.getTime() - VN_OFFSET_MS)
}

export type GuideOverride = { next?: string; guide?: string[] }

export function buildPipelineView(
  def: PipelineDefinition,
  stepKey: string,
  actor: PipelineActor,
  item: PipelineItemContext & {
    /** Name of the person holding the item when the step has a personal holder (e.g. the writer at Nháp). */
    holderName?: string | null
    /** When the item entered its current step, for the deadline. */
    enteredStepAt?: string | null
    history?: PipelineHistoryEntry[]
    guide?: Record<string, GuideOverride>
  },
  now: Date = new Date(),
): PipelineView {
  const step = findStep(def, stepKey) ?? { key: stepKey, label: stepKey, tone: 'slate' as const, holder: '—', next: '', guide: [] }
  const position = def.mainPath.indexOf(stepKey) + 1
  const progress = def.mainPath.map((key, index) => ({
    key,
    label: findStep(def, key)?.label ?? key,
    state: position === 0 ? ('todo' as const) : index + 1 < position ? ('done' as const) : index + 1 === position ? ('current' as const) : ('todo' as const),
  }))
  // "Hẹn giờ" sits between Đã duyệt and Đã đăng: show Đã duyệt as done.
  if (position === 0 && stepKey === 'SCHEDULED') {
    for (const p of progress) if (p.key !== 'PUBLISHED') p.state = 'done'
  }
  const override = item.guide?.[stepKey] ?? {}
  let due: PipelineView['current']['due']
  if (step.dueWorkingDays && item.enteredStepAt && !step.final) {
    const at = addWorkingDays(new Date(item.enteredStepAt), step.dueWorkingDays)
    due = { at: at.toISOString(), overdue: at.getTime() < now.getTime() }
  }
  return {
    flowLabel: def.label,
    progress,
    current: {
      key: step.key,
      label: step.label,
      tone: step.tone,
      holder: item.holderName && step.holderIsCreator ? `${item.holderName} (${step.holder.toLowerCase()})` : step.holder,
      next: override.next?.trim() || step.next,
      position,
      total: def.mainPath.length,
      ...(due ? { due } : {}),
    },
    actions: actionsFor(def, stepKey, actor, item),
    guide: override.guide?.length ? override.guide : step.guide,
    history: item.history ?? [],
  }
}
