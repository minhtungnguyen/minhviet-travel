'use client'

import { useMemo, useState, useTransition, type ReactNode } from 'react'
import { optimizedSrc } from '@/lib/media/optimized-image'
import Link from 'next/link'
import { AlertCircle, ArrowDown, ArrowUp, CheckCircle2, Copy, ExternalLink, Eye, EyeOff, ImageIcon, Pencil, Pin, Plus, Search, Sparkles } from 'lucide-react'
import { TrashRowButton } from '@/components/admin/trash/trash-row-button'
import type { ProgramActionResult } from '@/lib/programs/action-result'
import type { LiveState } from '@/lib/programs/ops'
import type { TrashKind } from '@/lib/trash/kinds'
import { cn } from '@/lib/utils'

export type ProgramListRow = {
  id: string
  slug: string
  title: string
  image: string
  /** "2 ngày 1 đêm · Miền Bắc". */
  detail: string
  /** Real customer or school, staff only. */
  clientName: string
  state: LiveState
  onWeb: boolean
  featured: boolean
  /** Extra words the search box looks in. */
  search: string
  /** Values per filter key. */
  filters: Record<string, string[]>
  /** Section of the list; order is kept inside it. */
  group?: string
}

export type ProgramListActions = {
  loadBuiltIns: () => Promise<ProgramActionResult>
  setVisible: (id: string, visible: boolean) => Promise<ProgramActionResult>
  pin: (id: string, pinned: boolean) => Promise<ProgramActionResult>
  move: (id: string, step: -1 | 1) => Promise<ProgramActionResult>
  remove: (id: string) => Promise<ProgramActionResult>
}

export const STATE_LABEL: Record<LiveState, { label: string; className: string }> = {
  draft: { label: 'Bản nháp, chưa đăng', className: 'bg-mv-ice-blue text-mv-deep-navy' },
  live: { label: 'Đang hiện', className: 'bg-success/15 text-success' },
  hidden: { label: 'Đang ẩn', className: 'bg-muted text-muted-foreground' },
  changed: { label: 'Đang hiện, có bản sửa chờ đăng', className: 'bg-amber-100 text-amber-900' },
}

const SELECT = 'h-10 min-w-[45%] flex-1 rounded-lg border border-border bg-background px-3 text-sm text-foreground sm:min-w-0 sm:flex-none'
const ICON_BUTTON = 'grid size-8 place-items-center sm:size-9 rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-30'
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase()

/** One row per programme: used by Tour đoàn thiết kế riêng and Tour học sinh, sinh viên. */
export function ProgramTableList({ heading, intro, rows, filters, groups, searchHint, clientLabel, missingBuiltIns, pinLabels, adminPath, webPath, publicPath, importHref, trashKind, actions, footer, canUpdate, canPublish }: {
  heading: string
  /** After the counts. */
  intro?: string
  rows: ProgramListRow[]
  filters: { key: string; label: string; all: string; options: { value: string; label: string }[] }[]
  /** Sections, in the order of the website. Rows of an unknown group come last. */
  groups?: { id: string; label: string }[]
  searchHint: string
  clientLabel: string
  /** Built-in programmes added after the table was filled. */
  missingBuiltIns: number
  /** Left out = pinning has no effect on the website, so it is not shown. */
  pinLabels?: { pin: string; unpin: string }
  adminPath: string
  webPath: string
  publicPath: (slug: string) => string
  /** Left out = may not send files to AI Import. */
  importHref?: string
  trashKind: TrashKind
  actions: ProgramListActions
  footer: ReactNode
  canUpdate: boolean
  canPublish: boolean
}) {
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<Record<string, string>>({})
  const [status, setStatus] = useState('')
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, startTransition] = useTransition()

  const filtered = Boolean(query.trim() || status || Object.values(picked).some(Boolean))
  const shown = useMemo(() => {
    const q = plain(query.trim())
    return rows.filter(
      (r) =>
        (!q || plain(`${r.title} ${r.search} ${r.clientName}`).includes(q)) &&
        Object.entries(picked).every(([key, value]) => !value || r.filters[key]?.includes(value)) &&
        (!status || r.state === status),
    )
  }, [rows, query, picked, status])

  const known = new Set(groups?.map((g) => g.id))
  const sections = groups
    ? [...groups.map((g) => ({ label: g.label, rows: shown.filter((r) => r.group === g.id) })), { label: 'Chưa xếp vào cấp học đang mở', rows: shown.filter((r) => !known.has(r.group ?? '')) }].filter((s) => s.rows.length > 0)
    : [{ label: '', rows: shown }]

  const run = (action: () => Promise<ProgramActionResult>) =>
    startTransition(async () => {
      const result = await action()
      setMessage({ ok: result.ok, text: result.message })
    })

  return (
    <div className="max-w-6xl space-y-5 pb-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">{heading}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {rows.length} chương trình mẫu, {rows.filter((r) => r.onWeb).length} đang hiện trên web, {rows.filter((r) => r.state === 'draft' || r.state === 'changed').length} chờ đăng{intro ? `, ${intro}` : ''}.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={webPath} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-background px-4 text-sm font-semibold text-foreground hover:bg-secondary">
            <ExternalLink className="size-4" /> Xem trên web
          </a>
          {importHref && (
            <Link href={importHref} className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-background px-4 text-sm font-semibold text-foreground hover:bg-secondary">
              <Sparkles className="size-4" /> Nhập bằng AI
            </Link>
          )}
          {canUpdate && (
            <Link href={`${adminPath}/new`} className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-deep">
              <Plus className="size-4" /> Thêm chương trình
            </Link>
          )}
        </div>
      </div>

      {missingBuiltIns > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-mv-ice-blue px-4 py-3 text-sm text-foreground">
          <span>Có {missingBuiltIns} chương trình soạn sẵn chưa nằm trong danh sách. Nạp vào dạng nháp, xem lại rồi đăng.</span>
          <button type="button" disabled={busy} onClick={() => run(actions.loadBuiltIns)} className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-deep disabled:opacity-60">
            Nạp {missingBuiltIns} chương trình
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <label className="relative min-w-full flex-1 sm:min-w-56">
          <span className="sr-only">Tìm chương trình</span>
          <Search className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={searchHint} className="h-10 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm" />
        </label>
        {filters.map((f) => (
          <select key={f.key} aria-label={f.label} className={SELECT} value={picked[f.key] ?? ''} onChange={(e) => setPicked((p) => ({ ...p, [f.key]: e.target.value }))}>
            <option value="">{f.all}</option>
            {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        ))}
        <select aria-label="Trạng thái" className={SELECT} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Mọi trạng thái</option>
          {(['draft', 'changed', 'live', 'hidden'] as const).map((s) => <option key={s} value={s}>{STATE_LABEL[s].label}</option>)}
        </select>
      </div>

      {shown.length === 0 && <p className="rounded-xl border border-border bg-card px-4 py-10 text-center text-sm text-muted-foreground">Không có chương trình nào khớp bộ lọc.</p>}
      {sections.map((section) => section.rows.length > 0 && (
      <section key={section.label} className="space-y-2">
      {section.label && <h2 className="font-display text-lg font-semibold text-foreground">{section.label} <span className="text-sm font-normal text-muted-foreground">({section.rows.length})</span></h2>}
      <ul className={cn('divide-y divide-border overflow-hidden rounded-xl border border-border bg-card', busy && 'opacity-60')}>
        {section.rows.map((r, index) => {
          return (
            <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 md:flex-nowrap">
              <Link href={`${adminPath}/${r.slug}`} className="flex min-w-0 flex-1 basis-full items-center gap-4 md:basis-auto">
                <span className="grid aspect-[4/3] w-24 shrink-0 place-items-center overflow-hidden rounded-lg bg-secondary">
                  {r.image ? (
                    // eslint-disable-next-line @next/next/no-img-element -- preview of any path or Library URL
                    <img src={optimizedSrc(r.image, 256)} alt="" loading="lazy" className="size-full object-cover" />
                  ) : (
                    <ImageIcon className="size-6 text-muted-foreground" />
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold text-foreground">{r.title}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{r.detail}</span>
                  {r.clientName && <span className="mt-0.5 block text-xs text-muted-foreground">{clientLabel}: {r.clientName}</span>}
                  <span className={cn('mt-1.5 inline-block rounded-full px-2.5 py-0.5 text-xs font-medium', STATE_LABEL[r.state].className)}>{STATE_LABEL[r.state].label}</span>
                </span>
              </Link>
              <div className="ml-auto flex flex-wrap items-center justify-end gap-1 md:shrink-0 md:flex-nowrap">
                {canPublish && r.state !== 'draft' && (
                  <button type="button" disabled={busy} title={r.onWeb ? 'Ẩn khỏi web' : 'Hiện lại trên web'} aria-label={r.onWeb ? `Ẩn ${r.title} khỏi web` : `Hiện lại ${r.title}`} onClick={() => run(() => actions.setVisible(r.id, !r.onWeb))} className={ICON_BUTTON}>
                    {r.onWeb ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                  </button>
                )}
                {pinLabels && canUpdate && (
                  <button type="button" disabled={busy} aria-pressed={r.featured} title={r.featured ? pinLabels.unpin : pinLabels.pin} aria-label={`${r.featured ? pinLabels.unpin : pinLabels.pin}: ${r.title}`} onClick={() => run(() => actions.pin(r.id, !r.featured))} className={cn(ICON_BUTTON, r.featured && 'text-mv-journey-blue')}>
                    <Pin className={cn('size-4', r.featured && 'fill-current')} />
                  </button>
                )}
                {canUpdate && (
                  <>
                    <button type="button" disabled={busy || filtered || index === 0} title={filtered ? 'Bỏ bộ lọc để đổi thứ tự' : 'Đưa lên'} aria-label={`Đưa ${r.title} lên`} onClick={() => run(() => actions.move(r.id, -1))} className={ICON_BUTTON}>
                      <ArrowUp className="size-4" />
                    </button>
                    <button type="button" disabled={busy || filtered || index === section.rows.length - 1} title={filtered ? 'Bỏ bộ lọc để đổi thứ tự' : 'Đưa xuống'} aria-label={`Đưa ${r.title} xuống`} onClick={() => run(() => actions.move(r.id, 1))} className={ICON_BUTTON}>
                      <ArrowDown className="size-4" />
                    </button>
                    <Link href={`${adminPath}/new?tu=${r.slug}`} title="Nhân bản" aria-label={`Nhân bản ${r.title}`} className={ICON_BUTTON}>
                      <Copy className="size-4" />
                    </Link>
                  </>
                )}
                {r.onWeb && (
                  <a href={publicPath(r.slug)} target="_blank" rel="noopener noreferrer" title="Xem trên web" aria-label={`Xem ${r.title} trên web`} className={cn(ICON_BUTTON, 'max-sm:hidden')}>
                    <ExternalLink className="size-4" />
                  </a>
                )}
                {canUpdate && (canPublish || !r.onWeb) && <TrashRowButton kind={trashKind} id={r.id} name={r.title} noun="chương trình" live={r.onWeb} action={actions.remove} />}
                <Link href={`${adminPath}/${r.slug}`} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-semibold text-foreground hover:bg-secondary">
                  <Pencil className="size-3.5" /> {canUpdate ? 'Sửa' : 'Xem'}
                </Link>
              </div>
            </li>
          )
        })}
      </ul>
      </section>
      ))}

      <p className="text-xs text-muted-foreground">{footer}</p>

      {message && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background/95 backdrop-blur lg:left-64">
          <p role={message.ok ? 'status' : 'alert'} className={cn('flex max-w-6xl items-center gap-1.5 px-4 py-3 text-sm sm:px-6', message.ok ? 'text-emerald-700' : 'text-destructive')}>
            {message.ok ? <CheckCircle2 className="size-4" /> : <AlertCircle className="size-4" />} {message.text}
          </p>
        </div>
      )}
    </div>
  )
}
