/**
 * Pipeline = how one kind of work moves from step to step (bài viết, việc
 * Nhập bằng AI, tour, lead). This is a DECLARATION, not an engine: each
 * flow keeps its own table and status column, and the database keeps its
 * own guard triggers as the last line of defence. The declaration lets the
 * server (a) refuse an action before writing and (b) tell the page which
 * buttons this person may press, and why the others are locked.
 *
 * Client-safe: no Supabase or server-only import.
 */

export type PipelineTone = 'slate' | 'amber' | 'sky' | 'emerald' | 'violet' | 'red'

export type PipelineStep = {
  key: string
  label: string
  tone: PipelineTone
  /** Who normally holds the work at this step, in plain words. */
  holder: string
  /** "Việc tiếp theo" shown under the step. Overridable in Admin → Nội dung trang. */
  next: string
  /** Checklist for this step ("Hướng dẫn bước này"). Overridable in Admin → Nội dung trang. */
  guide: string[]
  /** The holder is the person who created the item (shown by name). */
  holderIsCreator?: boolean
  /** Working days the step may take before it shows as overdue. */
  dueWorkingDays?: number
  /** A step the work ends at (no "việc tiếp theo" countdown). */
  final?: boolean
}

export type PipelineAction = {
  key: string
  label: string
  from: string[]
  to: string
  /** The person needs ANY of these permission keys. */
  permissions: string[]
  /** A written reason is required (stored in the history). */
  reasonRequired?: boolean
  /** The person who created the item may not take this action on it (see SELF_APPROVAL_EXEMPT_ROLES). */
  noSelfApproval?: boolean
}

export type PipelineDefinition = {
  key: string
  label: string
  steps: PipelineStep[]
  /** Steps shown on the progress bar, in order. Others (Lưu trữ, Lỗi…) show as a side badge. */
  mainPath: string[]
  actions: PipelineAction[]
}

/** What the server tells the page about one action. */
export type PipelineActionView = {
  key: string
  label: string
  allowed: boolean
  reasonRequired: boolean
  /** Why it is locked, e.g. "Cần quyền: Duyệt bài". */
  why?: string
}

export type PipelineHistoryEntry = {
  at: string
  who: string
  what: string
  reason?: string
}

/** Everything <PipelineCard> needs. Plain data, safe to pass to a client component. */
export type PipelineView = {
  flowLabel: string
  progress: { key: string; label: string; state: 'done' | 'current' | 'todo' }[]
  current: {
    key: string
    label: string
    tone: PipelineTone
    holder: string
    next: string
    /** 1-based position on the progress bar, 0 when the step is off the bar. */
    position: number
    total: number
    due?: { at: string; overdue: boolean }
  }
  actions: PipelineActionView[]
  guide: string[]
  history: PipelineHistoryEntry[]
}
