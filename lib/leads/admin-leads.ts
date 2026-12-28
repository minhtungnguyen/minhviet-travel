import { isPostCode } from '@/lib/share-kit/post-code'
import { channelLabel, ATTRIBUTION_CHANNELS, type AttributionChannel } from '@/lib/attribution/attribution'
import { formatLeadValue, LEAD_FIELD_LABELS } from '@/lib/leads/lead-email'

/**
 * Admin → Yêu cầu tư vấn: pure helpers (no I/O) shared by the list page,
 * the server actions and the CSV export. Rows come from `form_submissions`
 * (written by lib/leads/lead-channels.ts). Pipeline columns `sales_stage`
 * and `is_read` exist since migration 0027; `status` stays the
 * processing/spam flag (SPAM rows are hidden from the normal tabs).
 */

/**
 * Sales pipeline (CRM tháng 2, migration 0041): six fixed stage keys. The
 * wording each team sees is an Admin setting (leads.stage_label_*), so these
 * labels are only the defaults. The company never says "thua": a lead that
 * does not buy is "Khách không mua" plus a reason.
 */
export const SALES_STAGES = ['new', 'contacted', 'quoted', 'negotiating', 'won', 'lost'] as const
export type SalesStage = (typeof SALES_STAGES)[number]
/** Stages still being worked (count towards open pipeline value). */
export const OPEN_STAGES: readonly SalesStage[] = ['new', 'contacted', 'quoted', 'negotiating']

export const SALES_STAGE_LABEL: Record<SalesStage, string> = {
  new: 'Mới',
  contacted: 'Đã liên hệ',
  quoted: 'Đã gửi báo giá',
  negotiating: 'Đang thương lượng',
  won: 'Đã chốt',
  lost: 'Khách không mua',
}

export const DEFAULT_LOST_REASONS = ['Giá cao', 'Lịch trình bận nên thay đổi', 'Bên khác giá tốt hơn', 'Không liên lạc được', 'Khách hủy đơn', 'Khác'] as const

export type PipelineConfig = { labels: Record<SalesStage, string>; lostReasons: string[] }
export const DEFAULT_PIPELINE_CONFIG: PipelineConfig = { labels: SALES_STAGE_LABEL, lostReasons: [...DEFAULT_LOST_REASONS] }

/**
 * Rows of lead_pipeline_config() (policies/0026): leads.stage_label_<stage>
 * and leads.lost_reasons ("a; b; c"). Blank or unknown values fall back to
 * the defaults so a half-filled setting never shows an empty label.
 */
export function pipelineConfigFromRows(rows: { key: string; value: unknown }[]): PipelineConfig {
  const labels = { ...SALES_STAGE_LABEL }
  let lostReasons: string[] = [...DEFAULT_LOST_REASONS]
  for (const r of rows) {
    const value = typeof r.value === 'string' ? r.value.trim() : ''
    if (!value) continue
    const m = /^leads\.stage_label_(\w+)$/.exec(r.key)
    if (m && isSalesStage(m[1])) labels[m[1]] = value.slice(0, 40)
    if (r.key === 'leads.lost_reasons') {
      const list = [...new Set(value.split(/[;\n]/).map((x) => x.trim().slice(0, 120)).filter(Boolean))]
      if (list.length) lostReasons = list
    }
  }
  return { labels, lostReasons }
}

/** "12.500.000 ₫"; '' for no value. */
const vnd = new Intl.NumberFormat('vi-VN')
export const formatVnd = (n: number | null | undefined) => (n == null || !Number.isFinite(n) ? '' : `${vnd.format(n)} ₫`)

/** "12.500.000", "12,5 triệu", "12500000 đ" → 12500000; null for blank; NaN for junk. */
export function parseVnd(text: string): number | null {
  const t = text.trim().toLowerCase()
  if (!t) return null
  const million = /^(\d+(?:[.,]\d+)?)\s*(tr|triệu|trieu)\b/.exec(t)
  if (million) return Math.round(Number(million[1].replace(',', '.')) * 1_000_000)
  const digits = t.replace(/[\s.,đ₫vnd]/g, '')
  return /^\d{1,12}$/.test(digits) ? Number(digits) : Number.NaN
}

export const MAX_DEAL_VALUE = 100_000_000_000

export const isSalesStage = (v: unknown): v is SalesStage => typeof v === 'string' && (SALES_STAGES as readonly string[]).includes(v)

/** Tabs on the list page: the six stages, everything, or spam. */
export const LEAD_TABS = [...SALES_STAGES, 'all', 'spam'] as const
export type LeadTab = (typeof LEAD_TABS)[number]
export const LEAD_TAB_LABEL: Record<LeadTab, string> = { ...SALES_STAGE_LABEL, all: 'Tất cả', spam: 'Spam' }
export const parseLeadTab = (v: unknown): LeadTab => ((LEAD_TABS as readonly string[]).includes(String(v)) ? (v as LeadTab) : 'new')

export type AdminLead = {
  id: string
  submittedAt: string
  fullName: string
  phone: string
  email: string
  organization: string
  service: string
  intent: string
  message: string
  pageTitle: string
  sourceUrl: string
  channel: string
  /** Raw last_channel (google_search, zalo, …) for the "Nguồn" filter; 'manual' for leads typed in by staff. */
  channelKey: string
  /** Ticked "Đồng ý nhận tin" on the form (migration 0038 keeps when + the sentence seen). */
  consentMarketing: boolean
  consentAt: string
  campaign: string
  stage: SalesStage
  /** When the lead last moved stage (migration 0041); '' before it. */
  stageChangedAt: string
  /** Only for "Khách không mua": the reason picked + optional note. */
  lostReason: string
  lostNote: string
  /** Hồ sơ khách (migration 0042): the person and, for businesses, the company; '' when not linked. */
  contactId: string
  accountId: string
  /** Which product the lead is about (migration 0070): set from the page it was sent on, staff can change it; '' = none. */
  productType: string
  productKey: string
  isRead: boolean
  isSpam: boolean
  /** Why the website's spam checks filed it under Spam on arrival (lib/leads/spam-guard.ts); [] when staff marked it or it is not spam. */
  autoSpamReasons: string[]
  /** user_profiles.id of the staff member handling the lead; '' = not assigned yet (migration 0035). */
  assignedTo: string
  assignedAt: string
  /** "Bước tiếp theo" + its deadline, last logged contact (migration 0036); '' when not set. */
  /** Merged into this older lead (migration 0037); '' = not merged. Merged leads leave the working tabs. */
  duplicateOf: string
  /** "Zalo cá nhân - Lan" for leads typed in by staff; '' for web forms. */
  sourceLabel: string
  createdBy: string
  /** 0912345678 form of the phone, for duplicate hints. */
  phoneKey: string
  emailKey: string
  nextAction: string
  nextActionDueAt: string
  lastContactedAt: string
  /** Every field the visitor sent, labelled, in a stable order (for the detail view and CSV). */
  details: { label: string; value: string }[]
}

const str = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v))

/** Payload keys never shown: internal, duplicated in columns, or noisy. */
const HIDDEN_KEYS = new Set(['sessionId', 'serviceInterestLabel', 'formSource', 'attribution', 'pageTitle', 'pageUrl', 'submittedAt', 'spamCheck', 'ipHash', 'channel'])

function autoSpamReasons(payload: Record<string, unknown>): string[] {
  const check = payload.spamCheck
  if (!check || typeof check !== 'object') return []
  const reasons = (check as { reasons?: unknown }).reasons
  return Array.isArray(reasons) ? reasons.filter((r): r is string => typeof r === 'string') : []
}

export function rowToAdminLead(row: Record<string, unknown>): AdminLead {
  const payload = (row.payload && typeof row.payload === 'object' ? row.payload : {}) as Record<string, unknown>
  const service = str(payload.serviceInterestLabel) || str(payload.serviceInterest)
  const lastChannel = str(row.last_channel)
  const channel = str(row.source_label) || ((ATTRIBUTION_CHANNELS as readonly string[]).includes(lastChannel) ? channelLabel(lastChannel as AttributionChannel) : '')

  const details: { label: string; value: string }[] = []
  const push = (key: string, value: unknown) => {
    if (value === undefined || value === null || value === '') return
    details.push({ label: LEAD_FIELD_LABELS[key] ?? key, value: formatLeadValue(key, value) })
  }
  push('intent', row.submission_type)
  push('fullName', row.full_name)
  push('organization', payload.organization)
  push('phone', row.phone)
  push('email', row.email)
  push('serviceInterest', service)
  for (const [key, value] of Object.entries(payload)) {
    if (HIDDEN_KEYS.has(key) || ['organization', 'serviceInterest', 'intent', 'fullName', 'phone', 'email'].includes(key)) continue
    push(key, value)
  }
  // Leads typed in by staff keep the title too (payload.sharePost).
  if (!payload.sharePost && isPostCode(row.utm_content)) push('sharePost', row.utm_content)
  push('pageTitle', row.page_title)
  push('pageUrl', row.source_url)
  push('source', payload.formSource)
  if (payload.attribution && typeof payload.attribution === 'object') push('attribution', payload.attribution)

  return {
    id: str(row.id),
    submittedAt: str(row.submitted_at || row.created_at),
    fullName: str(row.full_name),
    phone: str(row.phone),
    email: str(row.email),
    organization: str(payload.organization),
    service,
    intent: formatLeadValue('intent', str(row.submission_type)),
    message: str(payload.message),
    pageTitle: str(row.page_title),
    sourceUrl: str(row.source_url),
    channel,
    channelKey: (str(row.source_label) || payload.formSource === 'manual-entry') ? 'manual' : lastChannel,
    consentMarketing: row.consent_marketing === true,
    consentAt: str(row.consent_marketing_at),
    campaign: str(row.utm_campaign),
    stage: isSalesStage(row.sales_stage) ? row.sales_stage : 'new',
    stageChangedAt: str(row.stage_changed_at),
    lostReason: str(row.lost_reason),
    lostNote: str(row.lost_note),
    contactId: str(row.contact_id),
    accountId: str(row.account_id),
    productType: str(row.product_type),
    productKey: str(row.product_key),
    isRead: Boolean(row.is_read),
    isSpam: row.status === 'SPAM',
    autoSpamReasons: row.status === 'SPAM' ? autoSpamReasons(payload) : [],
    assignedTo: str(row.assigned_to),
    assignedAt: str(row.assigned_at),
    duplicateOf: str(row.duplicate_of),
    sourceLabel: str(row.source_label),
    createdBy: str(row.created_by),
    phoneKey: normalizePhone(str(row.phone)),
    emailKey: str(row.email).trim().toLowerCase(),
    nextAction: str(row.next_action),
    nextActionDueAt: str(row.next_action_due_at),
    lastContactedAt: str(row.last_contacted_at),
    details,
  }
}

/** Free-text search over the fields staff look people up by. Vietnamese accents ignored. */
export function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
}

export function leadMatches(lead: AdminLead, query: string): boolean {
  const q = fold(query.trim())
  if (!q) return true
  const digits = q.replace(/\D/g, '')
  const hay = fold([lead.fullName, lead.organization, lead.email, lead.service, lead.message, lead.pageTitle].join(' '))
  return hay.includes(q) || (digits.length >= 3 && lead.phone.replace(/\D/g, '').includes(digits))
}

/**
 * "Người phụ trách" filter: everyone, me, not assigned yet, or one staff id.
 * Anything else (typo, old link) falls back to everyone.
 */
export type AssigneeFilter = 'all' | 'me' | 'none' | string
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const isUuid = (v: unknown): v is string => typeof v === 'string' && UUID_RE.test(v)
export const parseAssigneeFilter = (v: unknown): AssigneeFilter => (v === 'me' || v === 'none' || isUuid(v) ? (v as string) : 'all')

export function matchesAssignee(lead: AdminLead, filter: AssigneeFilter, me: string): boolean {
  if (filter === 'all') return true
  if (filter === 'none') return !lead.assignedTo
  if (filter === 'me') return Boolean(me) && lead.assignedTo === me
  return lead.assignedTo === filter
}

/** Calendar day in Vietnam time, e.g. "2026-12-07". */
const vnDay = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(d)

/**
 * Where a lead's next step stands. Closed leads (won/lost/spam) never count
 * as overdue: nothing is left to do.
 */
export type DueState = 'none' | 'overdue' | 'today' | 'upcoming'
export function dueState(lead: Pick<AdminLead, 'nextActionDueAt' | 'stage' | 'isSpam'>, now: Date = new Date()): DueState {
  if (!lead.nextActionDueAt || lead.isSpam || lead.stage === 'won' || lead.stage === 'lost') return 'none'
  const due = new Date(lead.nextActionDueAt)
  if (Number.isNaN(due.getTime())) return 'none'
  if (due.getTime() < now.getTime()) return 'overdue'
  return vnDay(due) === vnDay(now) ? 'today' : 'upcoming'
}

export const DUE_LABEL: Record<Exclude<DueState, 'none'>, string> = { overdue: 'Quá hạn', today: 'Đến hạn hôm nay', upcoming: 'Hẹn' }

/** ISO → value for <input type="datetime-local"> in the browser's own time zone. */
export function toLocalInput(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Timeline entry kinds (lead_interactions.kind). */
export const INTERACTION_KINDS = ['call', 'zalo', 'email', 'meeting', 'note'] as const
export type InteractionKind = (typeof INTERACTION_KINDS)[number]
export const INTERACTION_LABEL: Record<InteractionKind, string> = { call: 'Gọi điện', zalo: 'Zalo', email: 'Email', meeting: 'Gặp mặt', note: 'Ghi chú' }
export const isInteractionKind = (v: unknown): v is InteractionKind => typeof v === 'string' && (INTERACTION_KINDS as readonly string[]).includes(v)
export type LeadInteraction = { id: string; submissionId: string; kind: InteractionKind; body: string; createdBy: string; createdAt: string }

/** "Nguồn" filter: every attribution channel plus leads typed in from personal chats. */
export const SOURCE_FILTERS = [...ATTRIBUTION_CHANNELS, 'manual'] as const
export type SourceFilter = (typeof SOURCE_FILTERS)[number] | 'all'
export const parseSourceFilter = (v: unknown): SourceFilter => ((SOURCE_FILTERS as readonly string[]).includes(String(v)) ? (v as SourceFilter) : 'all')
export const sourceFilterLabel = (v: Exclude<SourceFilter, 'all'>) => (v === 'manual' ? 'Nhập tay (chat cá nhân)' : channelLabel(v))

export function filterLeads(
  leads: AdminLead[],
  tab: LeadTab,
  opts: { unreadOnly?: boolean; query?: string; assignee?: AssigneeFilter; me?: string; overdueOnly?: boolean; now?: Date; source?: SourceFilter; consentOnly?: boolean } = {},
): AdminLead[] {
  return leads.filter((l) => {
    if (opts.source && opts.source !== 'all' && l.channelKey !== opts.source) return false
    if (opts.consentOnly && !l.consentMarketing) return false
    if (!matchesAssignee(l, opts.assignee ?? 'all', opts.me ?? '')) return false
    if (opts.overdueOnly && dueState(l, opts.now) !== 'overdue') return false
    if (tab === 'spam') {
      if (!l.isSpam) return false
    } else {
      if (l.isSpam) return false
      if (l.duplicateOf && tab !== 'all') return false
      if (tab !== 'all' && l.stage !== tab) return false
    }
    if (opts.unreadOnly && l.isRead) return false
    return leadMatches(l, opts.query ?? '')
  })
}

export function countLeads(leads: AdminLead[], now: Date = new Date()): Record<LeadTab, number> & { unread: number; unassigned: number; overdue: number } {
  const counts = { new: 0, contacted: 0, quoted: 0, negotiating: 0, won: 0, lost: 0, all: 0, spam: 0, unread: 0, unassigned: 0, overdue: 0 }
  for (const l of leads) {
    if (l.isSpam) {
      counts.spam += 1
      continue
    }
    if (l.duplicateOf) continue
    counts.all += 1
    counts[l.stage] += 1
    if (!l.isRead) counts.unread += 1
    if (!l.assignedTo) counts.unassigned += 1
    if (dueState(l, now) === 'overdue') counts.overdue += 1
  }
  return counts
}

const dateTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' })
export const formatLeadTime = (iso: string) => (iso ? dateTime.format(new Date(iso)) : '')

/**
 * One CSV cell. Quotes always; doubles inner quotes; prefixes a `'` when the
 * text starts like a spreadsheet formula so opening the file in Excel can
 * never run what a visitor typed.
 */
export function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return `"${safe.replace(/"/g, '""')}"`
}

/** Staff id → display name (from list_lead_assignees). */
export type AssigneeNames = Record<string, string>

export const assigneeLabel = (id: string, names: AssigneeNames) => (!id ? 'Chưa giao' : names[id] || 'Nhân viên khác')

type CsvCtx = { names: AssigneeNames; labels: Record<SalesStage, string>; values?: DealValues }
const CSV_COLUMNS: [string, (l: AdminLead, names: AssigneeNames, ctx: CsvCtx) => string][] = [
  ['Thời điểm gửi', (l) => formatLeadTime(l.submittedAt)],
  ['Giai đoạn', (l, _n, ctx) => (l.isSpam ? 'Spam' : ctx.labels[l.stage])],
  ['Lý do khách không mua', (l) => (l.stage === 'lost' ? [l.lostReason, l.lostNote].filter(Boolean).join(' - ') : '')],
  ['Người phụ trách', (l, names) => assigneeLabel(l.assignedTo, names)],
  ['Bước tiếp theo', (l) => l.nextAction],
  ['Hạn xử lý', (l) => formatLeadTime(l.nextActionDueAt)],
  ['Liên hệ gần nhất', (l) => formatLeadTime(l.lastContactedAt)],
  ['Đã đọc', (l) => (l.isRead ? 'Có' : 'Chưa')],
  ['Loại khách', (l) => l.intent],
  ['Họ và tên', (l) => l.fullName],
  ['Đơn vị', (l) => l.organization],
  ['Số điện thoại', (l) => l.phone],
  ['Email', (l) => l.email],
  ['Dịch vụ quan tâm', (l) => l.service],
  ['Lời nhắn', (l) => l.message],
  ['Tại trang', (l) => l.pageTitle],
  ['Link trang', (l) => l.sourceUrl],
  ['Nguồn khách', (l) => l.channel],
  ['Chiến dịch', (l) => l.campaign],
  ['Đồng ý nhận tin', (l) => (l.consentMarketing ? `Có (${formatLeadTime(l.consentAt)})` : 'Không')],
  ['Chi tiết khác', (l) => l.details.filter((d) => !['Loại khách', 'Họ và tên', 'Đơn vị / Doanh nghiệp', 'Số điện thoại', 'Email', 'Nhu cầu quan tâm', 'Lời nhắn', 'Tại trang', 'Link trang', 'Nguồn khách'].includes(d.label)).map((d) => `${d.label}: ${d.value}`).join(' | ')],
]

/**
 * UTF-8 BOM so Excel shows Vietnamese correctly; CRLF line ends. The
 * "Giá trị dự kiến" column is only added when `values` is passed, i.e. for
 * people holding sales.deal_value.manage.
 */
export function leadsToCsv(
  leads: AdminLead[],
  names: AssigneeNames = {},
  opts: { labels?: Record<SalesStage, string>; values?: DealValues } = {},
): string {
  const ctx: CsvCtx = { names, labels: opts.labels ?? SALES_STAGE_LABEL, values: opts.values }
  const columns: typeof CSV_COLUMNS = opts.values
    ? [...CSV_COLUMNS.slice(0, 3), ['Giá trị dự kiến (VND)', (l) => (opts.values?.[l.id] != null ? String(opts.values[l.id]) : '')], ...CSV_COLUMNS.slice(3)]
    : CSV_COLUMNS
  const lines = [columns.map(([h]) => csvCell(h)).join(',')]
  for (const l of leads) lines.push(columns.map(([, get]) => csvCell(get(l, names, ctx))).join(','))
  return `﻿${lines.join('\r\n')}\r\n`
}

/** Lead id → estimated deal value in VND (lead_deal_values, only readable with sales.deal_value.manage). */
export type DealValues = Record<string, number>

export type PipelineSummaryRow = { stage: SalesStage; count: number; value: number }
/**
 * Count (and, when values are known, summed estimated value) per stage over
 * the leads this person can see; spam and merged leads left out.
 */
export function pipelineSummary(leads: AdminLead[], values: DealValues = {}): { rows: PipelineSummaryRow[]; openValue: number; wonValue: number } {
  const rows = SALES_STAGES.map((stage) => ({ stage, count: 0, value: 0 }))
  const at = Object.fromEntries(rows.map((r) => [r.stage, r])) as Record<SalesStage, PipelineSummaryRow>
  for (const l of leads) {
    if (l.isSpam || l.duplicateOf) continue
    at[l.stage].count += 1
    at[l.stage].value += values[l.id] ?? 0
  }
  return { rows, openValue: OPEN_STAGES.reduce((s, st) => s + at[st].value, 0), wonValue: at.won.value }
}

/** How many "Khách không mua" leads per reason, most frequent first. */
export function lostReasonBreakdown(leads: AdminLead[]): { reason: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const l of leads) if (!l.isSpam && !l.duplicateOf && l.stage === 'lost') counts.set(l.lostReason || 'Chưa ghi lý do', (counts.get(l.lostReason || 'Chưa ghi lý do') ?? 0) + 1)
  return [...counts.entries()].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count)
}

/** 0912345678 → 84912345678 for a zalo.me link; null when it is not a VN mobile-looking number. */
export function zaloPhone(phone: string): string | null {
  const d = phone.replace(/\D/g, '')
  if (/^0\d{9}$/.test(d)) return `84${d.slice(1)}`
  if (/^84\d{9}$/.test(d)) return d
  return null
}

/** Same rule as form_submissions.phone_normalized (migration 0037): digits only, 84xxxxxxxxx → 0xxxxxxxxx. */
export function normalizePhone(phone: string): string {
  const d = phone.replace(/\D/g, '')
  return /^84\d{9}$/.test(d) ? `0${d.slice(2)}` : d
}

/**
 * Leads (among those this person can see) that share a phone (>= 9 digits) or
 * email with another, not-merged lead. id → the other ids, oldest first.
 */
export function localDuplicates(leads: AdminLead[]): Record<string, string[]> {
  const live = leads.filter((l) => !l.isSpam && !l.duplicateOf)
  const byKey = new Map<string, AdminLead[]>()
  for (const l of live) {
    const keys = [l.phoneKey.length >= 9 ? `p:${l.phoneKey}` : '', l.emailKey ? `e:${l.emailKey}` : ''].filter(Boolean)
    for (const k of keys) byKey.set(k, [...(byKey.get(k) ?? []), l])
  }
  const out: Record<string, Set<string>> = {}
  for (const group of byKey.values()) {
    if (group.length < 2) continue
    for (const l of group) for (const o of group) if (o.id !== l.id) (out[l.id] ??= new Set()).add(o.id)
  }
  const when = new Map(leads.map((l) => [l.id, l.submittedAt]))
  return Object.fromEntries(Object.entries(out).map(([id, set]) => [id, [...set].sort((a, b) => (when.get(a) ?? '').localeCompare(when.get(b) ?? ''))]))
}

/** Channels for "Tạo khách từ chat cá nhân"; `attribution` fills last_channel so reports by source keep working. */
export const MANUAL_CHANNELS = [
  { key: 'zalo', label: 'Zalo cá nhân', attribution: 'zalo' },
  { key: 'facebook', label: 'Facebook cá nhân', attribution: 'facebook' },
  { key: 'phone', label: 'Điện thoại', attribution: 'direct' },
  { key: 'walk_in', label: 'Gặp trực tiếp', attribution: 'direct' },
  { key: 'referral', label: 'Người quen giới thiệu', attribution: 'other' },
] as const
export type ManualChannel = (typeof MANUAL_CHANNELS)[number]['key']
export const manualChannel = (key: unknown) => MANUAL_CHANNELS.find((c) => c.key === key)

/** "Zalo cá nhân - Lan" (max 120 chars, column check in migration 0037). */
export const manualSourceLabel = (channel: ManualChannel, staffName: string) => `${manualChannel(channel)?.label ?? 'Khác'} - ${staffName.trim() || 'nhân viên'}`.slice(0, 120)

/** contact id → how many live (not spam, not merged) requests that person has sent. */
export function visitsByContact(leads: AdminLead[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const l of leads) if (l.contactId && !l.isSpam && !l.duplicateOf) out[l.contactId] = (out[l.contactId] ?? 0) + 1
  return out
}
