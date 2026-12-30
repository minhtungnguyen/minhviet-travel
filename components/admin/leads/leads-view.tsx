import Link from 'next/link'
import { Building2, Download, ExternalLink, Mail, MessageCircle, Phone, Search, Sparkles, UserRound } from 'lucide-react'
import { LeadActions } from '@/components/admin/leads/lead-actions'
import { LeadProductPicker } from '@/components/admin/leads/lead-product-picker'
import type { ProductOption } from '@/lib/product-tags/product-ref'
import { LeadCompanyPicker } from '@/components/admin/customers/customer-forms'
import { LeadFollowUp } from '@/components/admin/leads/lead-follow-up'
import { LeadWorkItems } from '@/components/admin/work-items/lead-work-items'
import type { WorkItem } from '@/lib/work-items/work-items'
import { LeadMerge } from '@/components/admin/leads/lead-merge'
import { LeadAddPhone } from '@/components/admin/leads/lead-add-phone'
import type { PostRef } from '@/lib/share-kit/post-lookup'
import { ManualLeadForm } from '@/components/admin/leads/manual-lead-form'
import { assigneeLabel, countLeads, DEFAULT_PIPELINE_CONFIG, dueState, formatVnd, localDuplicates, lostReasonBreakdown, pipelineSummary, SOURCE_FILTERS, sourceFilterLabel, filterLeads, formatLeadTime, LEAD_TAB_LABEL, LEAD_TABS, zaloPhone, type AdminLead, type AssigneeFilter, type AssigneeNames, type DealValues, type LeadInteraction, type LeadTab, type PipelineConfig, type SourceFilter, visitsByContact } from '@/lib/leads/admin-leads'
import type { LeadAssignee } from '@/app/admin/leads/load'
import { cn } from '@/lib/utils'

type Extra = { overdueOnly?: boolean; source?: SourceFilter; consentOnly?: boolean }
function query(tab: LeadTab, unreadOnly: boolean, q: string, assignee: AssigneeFilter, { overdueOnly, source, consentOnly }: Extra = {}) {
  const p = new URLSearchParams({ giai_doan: tab })
  if (source && source !== 'all') p.set('nguon', source)
  if (consentOnly) p.set('dong_y', '1')
  if (unreadOnly) p.set('chua_doc', '1')
  if (overdueOnly) p.set('qua_han', '1')
  if (q) p.set('q', q)
  if (assignee !== 'all') p.set('phu_trach', assignee)
  return p.toString()
}

const STAGE_TONE: Record<AdminLead['stage'], string> = {
  new: 'bg-sky-50 text-sky-800',
  contacted: 'bg-amber-50 text-amber-800',
  quoted: 'bg-violet-50 text-violet-800',
  negotiating: 'bg-orange-50 text-orange-800',
  won: 'bg-emerald-50 text-emerald-700',
  lost: 'bg-slate-100 text-slate-600',
}

type Props = {
  leads: AdminLead[]
  truncated: boolean
  tab: LeadTab
  unreadOnly: boolean
  q: string
  assignee: AssigneeFilter
  me: string
  assignees: LeadAssignee[]
  names: AssigneeNames
  canAssign: boolean
  overdueOnly: boolean
  source: SourceFilter
  consentOnly: boolean
  interactions: Record<string, LeadInteraction[]>
  /** Stage names + reasons from Admin settings (lead_pipeline_config). */
  pipeline?: PipelineConfig
  /** CEO / sales managers / system admins: estimated values are shown and editable. */
  canSeeValue?: boolean
  values?: DealValues
  /** Companies this person can see (hồ sơ khách, migration 0042); empty before it. */
  accountOptions?: { id: string; name: string; taxCode: string }[]
  /** false until migration 0042 is applied: hides the company controls. */
  customersReady?: boolean
  /** Products staff can pick for a lead (migration 0070); productsReady false hides the control before it. */
  productOptions?: ProductOption[]
  productsReady?: boolean
  /** Share Kit posts with a code, for "Khách đến từ bài nào"; null before migration 0075. */
  posts?: PostRef[] | null
  /** sales_assistant.run: "Trả lời nhanh" on each lead. */
  canUseAssistant?: boolean
  /** Promises and tasks by lead id; null before migration 0082. */
  workItems?: Record<string, WorkItem[]> | null
}

/** Admin → Yêu cầu tư vấn list (render only; data and permission check live in app/admin/leads/page.tsx). */
export function LeadsView({ leads, truncated, tab, unreadOnly, q, assignee, me, assignees, names, canAssign, overdueOnly, source, consentOnly, interactions, pipeline = DEFAULT_PIPELINE_CONFIG, canSeeValue = false, values = {}, accountOptions = [], customersReady = false, productOptions = [], productsReady = false, posts = null, canUseAssistant = false, workItems = null }: Props) {
  const now = new Date()
  const labels = pipeline.labels
  const tabLabel = (t: LeadTab) => (t === 'all' || t === 'spam' ? LEAD_TAB_LABEL[t] : labels[t])
  const summary = pipelineSummary(leads, canSeeValue ? values : {})
  const reasons = lostReasonBreakdown(leads)
  const visits = visitsByContact(leads)
  const accountName = new Map(accountOptions.map((a) => [a.id, a.name]))
  const counts = countLeads(leads, now)
  const shown = filterLeads(leads, tab, { unreadOnly, query: q, assignee, me, overdueOnly, now, source, consentOnly })
  const filtered = Boolean(q || unreadOnly || overdueOnly || consentOnly || source !== 'all' || assignee !== 'all')
  const extra = { overdueOnly, source, consentOnly }
  const dups = localDuplicates(leads)
  const byId = new Map(leads.map((l) => [l.id, { id: l.id, name: l.fullName, submittedAt: l.submittedAt }]))

  return (
    <div className="max-w-5xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">Yêu cầu tư vấn</h1>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            Mọi form trên website (trang chủ, liên hệ, MICE, tour ghép, combo, thuê xe, visa, bảo hiểm, du thuyền, tài khoản doanh nghiệp…) đều lưu vào đây, đồng thời gửi email và Telegram như trước. Mỗi khách có một người phụ trách; nhân viên kinh doanh chỉ thấy khách mình phụ trách. Không có nút xóa: khách rác thì chuyển vào Spam.
          </p>
        </div>
        <a
          href={`/admin/leads/xuat-csv?${query(tab, unreadOnly, q, assignee, extra)}`}
          className="inline-flex items-center gap-2 rounded-lg bg-mv-journey-blue px-3.5 py-2 text-sm font-semibold text-white hover:opacity-90"
        >
          <Download className="size-4" /> Xuất Excel (CSV)
        </a>
      </div>

      <ManualLeadForm canAssign={canAssign} assignees={assignees} me={me} canUseAssistant={canUseAssistant} stageLabels={labels} posts={posts} />

      <section aria-label="Phễu bán hàng" className="rounded-xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-bold text-foreground">Phễu bán hàng</h2>
          {canSeeValue && (
            <p className="text-xs text-muted-foreground">
              Đang theo đuổi: <span className="font-semibold text-foreground">{formatVnd(summary.openValue) || '0 ₫'}</span> · Đã chốt: <span className="font-semibold text-emerald-700">{formatVnd(summary.wonValue) || '0 ₫'}</span>
            </p>
          )}
        </div>
        <ol className="mt-3 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {summary.rows.map((r) => (
            <li key={r.stage}>
              <Link href={`/admin/leads?${query(r.stage, unreadOnly, q, assignee, extra)}`} className={cn('block rounded-lg px-3 py-2 ring-1 ring-transparent hover:ring-border', STAGE_TONE[r.stage], r.stage === tab && 'ring-2 ring-mv-journey-blue')}>
                <span className="block text-xs font-semibold">{labels[r.stage]}</span>
                <span className="block text-lg font-bold">{r.count}</span>
                {canSeeValue && <span className="block text-xs opacity-80">{formatVnd(r.value) || '—'}</span>}
              </Link>
            </li>
          ))}
        </ol>
        {reasons.length > 0 && (
          <p className="mt-3 text-xs text-muted-foreground">
            Lý do khách không mua: {reasons.map((r) => `${r.reason} (${r.count})`).join(' · ')}
          </p>
        )}
      </section>

      <nav className="flex flex-wrap gap-2">
        {LEAD_TABS.map((t) => (
          <Link
            key={t}
            href={`/admin/leads?${query(t, unreadOnly, q, assignee, extra)}`}
            className={cn('rounded-full px-3.5 py-1.5 text-sm font-semibold ring-1', t === tab ? 'bg-mv-journey-blue text-white ring-mv-journey-blue' : 'bg-card text-foreground ring-border hover:bg-secondary')}
          >
            {tabLabel(t)} <span className="opacity-75">({counts[t]})</span>
          </Link>
        ))}
      </nav>

      <form method="get" className="flex flex-wrap items-center gap-3">
        <input type="hidden" name="giai_doan" value={tab} />
        <label className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            name="q"
            defaultValue={q}
            placeholder="Tìm tên, SĐT, email, đơn vị, dịch vụ…"
            className="w-80 max-w-full rounded-lg border border-border bg-white py-2 pr-3 pl-9 text-sm"
          />
        </label>
        <label className="inline-flex items-center gap-2 text-sm font-semibold">
          <UserRound className="size-4 text-muted-foreground" aria-hidden />
          <span className="sr-only">Người phụ trách</span>
          <select name="phu_trach" defaultValue={assignee} className="rounded-lg border border-border bg-white px-2.5 py-2 text-sm">
            <option value="all">Mọi người phụ trách</option>
            <option value="me">Khách của tôi</option>
            {(canAssign || counts.unassigned > 0) && <option value="none">Chưa giao ({counts.unassigned})</option>}
            {canAssign &&
              assignees.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
          </select>
        </label>
        <label className="inline-flex items-center gap-2 text-sm">
          <input type="checkbox" name="chua_doc" value="1" defaultChecked={unreadOnly} className="size-4" /> Chỉ chưa đọc ({counts.unread})
        </label>
        <label className="inline-flex items-center gap-2 text-sm font-semibold">
          <span className="sr-only">Nguồn khách</span>
          <select name="nguon" defaultValue={source} className="rounded-lg border border-border bg-white px-2.5 py-2 text-sm">
            <option value="all">Mọi nguồn</option>
            {SOURCE_FILTERS.map((s) => (
              <option key={s} value={s}>
                {sourceFilterLabel(s)}
              </option>
            ))}
          </select>
        </label>
        <label className="inline-flex items-center gap-2 text-sm">
          <input type="checkbox" name="dong_y" value="1" defaultChecked={consentOnly} className="size-4" /> Đồng ý nhận tin
        </label>
        <label className={cn('inline-flex items-center gap-2 text-sm', counts.overdue > 0 && 'font-semibold text-red-700')}>
          <input type="checkbox" name="qua_han" value="1" defaultChecked={overdueOnly} className="size-4" /> Quá hạn ({counts.overdue})
        </label>
        <button type="submit" className="rounded-lg bg-secondary px-3.5 py-2 text-sm font-semibold text-foreground ring-1 ring-border hover:bg-secondary/70">
          Lọc
        </button>
        {filtered && (
          <Link href={`/admin/leads?giai_doan=${tab}`} className="text-sm text-mv-journey-blue hover:underline">
            Bỏ lọc
          </Link>
        )}
      </form>

      {truncated && <p className="rounded-lg bg-amber-50 px-3.5 py-3 text-sm text-amber-900">Đang hiện 2.000 yêu cầu mới nhất. Cần xem cũ hơn, hãy báo đội kỹ thuật bật phân trang.</p>}

      {shown.length === 0 && <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">Không có yêu cầu nào ở mục này.</p>}

      <ul className="space-y-3">
        {shown.map((l) => {
          const zalo = zaloPhone(l.phone)
          return (
            <li key={l.id} className={cn('rounded-xl border bg-card p-4', dueState(l, now) === 'overdue' ? 'border-red-300 ring-1 ring-red-200' : l.isRead || l.isSpam ? 'border-border' : 'border-mv-journey-blue/40 ring-1 ring-mv-journey-blue/20')}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                {!l.isRead && !l.isSpam && <span className="rounded-full bg-mv-journey-blue px-2 py-0.5 font-semibold text-white">Chưa đọc</span>}
                <span className={cn('rounded-full px-2 py-0.5 font-semibold', l.isSpam ? 'bg-red-50 text-red-700' : STAGE_TONE[l.stage])}>{l.isSpam ? 'Spam' : labels[l.stage]}</span>
                {l.autoSpamReasons.length > 0 && (
                  <span className="rounded-full bg-red-50 px-2 py-0.5 font-medium text-red-700" title="Web tự chuyển vào Spam, không báo Telegram/email. Nếu là khách thật, bấm “Không phải spam”.">
                    Web tự chặn: {l.autoSpamReasons.join(' · ')}
                  </span>
                )}
                {!l.isSpam && l.stage === 'lost' && l.lostReason && (
                  <span className="rounded-full bg-slate-50 px-2 py-0.5 font-medium text-slate-700" title={l.lostNote || undefined}>
                    Lý do: {l.lostReason}
                    {l.lostNote ? ` · ${l.lostNote}` : ''}
                  </span>
                )}
                {canSeeValue && values[l.id] != null && <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-800">Giá trị dự kiến: {formatVnd(values[l.id])}</span>}
                <span>{formatLeadTime(l.submittedAt)}</span>
                <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold', l.assignedTo ? 'bg-violet-50 text-violet-800' : 'bg-amber-100 text-amber-900')}>
                  <UserRound className="size-3" aria-hidden /> {l.assignedTo ? `Phụ trách: ${l.assignedTo === me ? 'Tôi' : assigneeLabel(l.assignedTo, names)}` : 'Chưa giao'}
                </span>
                {l.service && <span className="font-semibold text-foreground">{l.service}</span>}
                {l.channel && <span>Nguồn: {l.channel}</span>}
                {l.consentMarketing && <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700" title={`Đồng ý lúc ${formatLeadTime(l.consentAt)}`}>Đồng ý nhận tin</span>}
                {l.sourceUrl && /^https?:\/\//.test(l.sourceUrl) && (
                  <a href={l.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-mv-journey-blue hover:underline">
                    {l.pageTitle || 'Trang gửi'} <ExternalLink className="size-3" />
                  </a>
                )}
              </div>
              {(l.accountId || (visits[l.contactId] ?? 0) > 1) && (
                <p className="mt-2 flex flex-wrap gap-2 text-xs">
                  {(visits[l.contactId] ?? 0) > 1 && <span className="rounded-full bg-violet-50 px-2 py-0.5 font-semibold text-violet-800">Khách quay lại · {visits[l.contactId]} lần liên hệ</span>}
                  {l.accountId && (
                    <Link href={`/admin/khach-hang?tab=cong-ty&q=${encodeURIComponent(accountName.get(l.accountId) ?? '')}`} className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 font-semibold text-sky-800 hover:underline">
                      <Building2 className="size-3" aria-hidden /> {accountName.get(l.accountId) ?? 'Công ty'}
                    </Link>
                  )}
                </p>
              )}
              <p className="mt-2 text-sm">
                <span className="font-semibold text-foreground">{l.fullName}</span>
                {l.organization && <span className="text-foreground/80"> · {l.organization}</span>}
                {l.intent && <span className="text-muted-foreground"> · {l.intent}</span>}
              </p>
              <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                {l.phone && (
                  <a href={`tel:${l.phone.replace(/\s/g, '')}`} className="inline-flex items-center gap-1 text-mv-journey-blue hover:underline">
                    <Phone className="size-3.5" aria-hidden /> {l.phone}
                  </a>
                )}
                {!l.phone && !l.isSpam && <LeadAddPhone id={l.id} stageLabels={labels} />}
                {zalo && (
                  <a href={`https://zalo.me/${zalo}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-mv-journey-blue hover:underline">
                    <MessageCircle className="size-3.5" aria-hidden /> Zalo
                  </a>
                )}
                {canUseAssistant && !l.isSpam && (
                  <Link href={`/admin/ai-hub/ban-hang?lead=${l.id}`} className="inline-flex items-center gap-1 font-semibold text-fuchsia-700 hover:underline">
                    <Sparkles className="size-3.5" aria-hidden /> Trả lời nhanh
                  </Link>
                )}
                {l.email && (
                  <a href={`mailto:${l.email}`} className="inline-flex items-center gap-1 text-mv-journey-blue hover:underline">
                    <Mail className="size-3.5" aria-hidden /> {l.email}
                  </a>
                )}
              </div>
              {l.message && <p className={cn('mt-2 text-sm leading-relaxed break-words whitespace-pre-line text-foreground/85', l.message.length > 600 && 'max-h-48 overflow-y-auto rounded-lg bg-secondary/40 p-3')}>{l.message}</p>}
              <details className="mt-2 text-sm">
                <summary className="cursor-pointer text-xs font-semibold text-mv-journey-blue">Xem đầy đủ thông tin khách gửi</summary>
                <dl className="mt-2 grid gap-x-4 gap-y-1 rounded-lg bg-secondary/40 p-3 sm:grid-cols-[180px_1fr]">
                  {l.details.map((d, i) => (
                    <div key={`${d.label}-${i}`} className="contents">
                      <dt className="text-xs font-semibold text-muted-foreground">{d.label}</dt>
                      <dd className="break-words whitespace-pre-line text-foreground/90">{d.value}</dd>
                    </div>
                  ))}
                </dl>
              </details>
              {(() => {
                const others = (dups[l.id] ?? []).map((id) => byId.get(id)).filter((o): o is NonNullable<typeof o> => Boolean(o))
                const older = others.find((o) => o.submittedAt < l.submittedAt)
                return <LeadMerge id={l.id} duplicateOf={l.duplicateOf} mergedInto={byId.get(l.duplicateOf)} others={others} olderTarget={older} />
              })()}
              <LeadFollowUp
                id={l.id}
                nextAction={l.nextAction}
                nextActionDueAt={l.nextActionDueAt}
                due={dueState(l, now)}
                interactions={interactions[l.id] ?? []}
                names={names}
                me={me}
              />
              {workItems && !l.isSpam && <LeadWorkItems lead={{ id: l.id, name: l.fullName }} items={workItems[l.id] ?? []} names={names} now={now} me={me} canAssign={canAssign} assignees={assignees} />}
              {customersReady && !l.isSpam && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <LeadCompanyPicker leadId={l.id} accountId={l.accountId} accounts={accountOptions} />
                </div>
              )}
              {productsReady && !l.isSpam && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <LeadProductPicker leadId={l.id} productType={l.productType} productKey={l.productKey} options={productOptions} />
                </div>
              )}
              <LeadActions
                key={`${l.id}-${l.stage}-${values[l.id] ?? ''}`}
                id={l.id}
                stage={l.stage}
                isRead={l.isRead}
                isSpam={l.isSpam}
                assignedTo={l.assignedTo}
                canAssign={canAssign}
                assignees={assignees}
                labels={labels}
                lostReasons={pipeline.lostReasons}
                canSeeValue={canSeeValue}
                value={values[l.id] ?? null}
              />
            </li>
          )
        })}
      </ul>
    </div>
  )
}
