'use client'

import { useMemo, useState, useTransition } from 'react'
import { optimizedSrc } from '@/lib/media/optimized-image'
import Link from 'next/link'
import { AlertCircle, ArrowDown, ArrowUp, CheckCircle2, Copy, ExternalLink, Eye, EyeOff, ImageIcon, Pencil, Pin, Plus, Search, Sparkles } from 'lucide-react'
import { TrashRowButton } from '@/components/admin/trash/trash-row-button'
import { loadBuiltInProgramsAction, moveProgramAction, pinProgramAction, removeProgramAction, setProgramVisibleAction, type ProgramActionResult } from '@/app/admin/tour-doan/actions'
import type { LiveState } from '@/lib/custom-tour/program-ops'
import { SAMPLE_PROGRAM_AUDIENCES, SAMPLE_PROGRAM_REGIONS, SAMPLE_PROGRAMS_PATH, sampleProgramPath, type SampleProgram } from '@/lib/custom-tour/sample-programs-content'
import { cn } from '@/lib/utils'

export type ProgramRow = Pick<SampleProgram, 'slug' | 'title' | 'route' | 'duration' | 'region' | 'audiences' | 'featured'> & {
  id: string
  image: string
  /** Real customer, staff only. */
  clientName: string
  hasPrice: boolean
  state: LiveState
  onWeb: boolean
}

export const STATE_LABEL: Record<LiveState, { label: string; className: string }> = {
  draft: { label: 'Bản nháp, chưa đăng', className: 'bg-mv-ice-blue text-mv-deep-navy' },
  live: { label: 'Đang hiện', className: 'bg-success/15 text-success' },
  hidden: { label: 'Đang ẩn', className: 'bg-muted text-muted-foreground' },
  changed: { label: 'Đang hiện, có bản sửa chờ đăng', className: 'bg-amber-100 text-amber-900' },
}

const SELECT = 'h-10 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-sm text-foreground sm:flex-none'
const ICON_BUTTON = 'grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-30'
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase()

export function ProgramList({ rows, missingBuiltIns, pinnedMode, canUpdate, canPublish, canImport }: {
  rows: ProgramRow[]
  /** Built-in programmes added after the table was filled. */
  missingBuiltIns: number
  /** "Mẫu hành trình" picks pinned programmes; in random mode the pin has no effect, so it is not shown. */
  pinnedMode: boolean
  canUpdate: boolean
  canPublish: boolean
  /** May send files to AI Import. */
  canImport: boolean
}) {
  const [query, setQuery] = useState('')
  const [region, setRegion] = useState('')
  const [audience, setAudience] = useState('')
  const [status, setStatus] = useState('')
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, startTransition] = useTransition()

  const filtered = Boolean(query.trim() || region || audience || status)
  const shown = useMemo(() => {
    const q = plain(query.trim())
    return rows.filter(
      (r) =>
        (!q || plain(`${r.title} ${r.route} ${r.clientName}`).includes(q)) &&
        (!region || r.region === region) &&
        (!audience || (r.audiences as string[]).includes(audience)) &&
        (!status || r.state === status),
    )
  }, [rows, query, region, audience, status])

  const run = (action: () => Promise<ProgramActionResult>) =>
    startTransition(async () => {
      const result = await action()
      setMessage({ ok: result.ok, text: result.message })
    })

  return (
    <div className="max-w-6xl space-y-5 pb-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">Tour đoàn thiết kế riêng</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {rows.length} chương trình mẫu, {rows.filter((r) => r.onWeb).length} đang hiện trên web, {rows.filter((r) => r.state === 'draft' || r.state === 'changed').length} chờ đăng, {rows.filter((r) => r.hasPrice).length} đã điền giá tham khảo.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={SAMPLE_PROGRAMS_PATH} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-background px-4 text-sm font-semibold text-foreground hover:bg-secondary">
            <ExternalLink className="size-4" /> Xem trên web
          </a>
          {canImport && (
            <Link href="/admin/nhap-ai?loai=custom_tour" className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-background px-4 text-sm font-semibold text-foreground hover:bg-secondary">
              <Sparkles className="size-4" /> Nhập bằng AI
            </Link>
          )}
          {canUpdate && (
            <Link href="/admin/tour-doan/new" className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-deep">
              <Plus className="size-4" /> Thêm chương trình
            </Link>
          )}
        </div>
      </div>

      {missingBuiltIns > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-mv-ice-blue px-4 py-3 text-sm text-foreground">
          <span>Có {missingBuiltIns} chương trình soạn sẵn chưa nằm trong danh sách. Nạp vào dạng nháp, xem lại rồi đăng.</span>
          <button type="button" disabled={busy} onClick={() => run(loadBuiltInProgramsAction)} className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-deep disabled:opacity-60">
            Nạp {missingBuiltIns} chương trình
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <label className="relative min-w-full flex-1 sm:min-w-56">
          <span className="sr-only">Tìm chương trình</span>
          <Search className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm theo tên, điểm đến, tên khách" className="h-10 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm" />
        </label>
        <select aria-label="Vùng" className={SELECT} value={region} onChange={(e) => setRegion(e.target.value)}>
          <option value="">Mọi vùng</option>
          {SAMPLE_PROGRAM_REGIONS.map((r) => <option key={r}>{r}</option>)}
        </select>
        <select aria-label="Nhóm khách" className={SELECT} value={audience} onChange={(e) => setAudience(e.target.value)}>
          <option value="">Mọi nhóm khách</option>
          {SAMPLE_PROGRAM_AUDIENCES.map((a) => <option key={a}>{a}</option>)}
        </select>
        <select aria-label="Trạng thái" className={SELECT} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Mọi trạng thái</option>
          {(['draft', 'changed', 'live', 'hidden'] as const).map((s) => <option key={s} value={s}>{STATE_LABEL[s].label}</option>)}
        </select>
      </div>

      <ul className={cn('divide-y divide-border overflow-hidden rounded-xl border border-border bg-card', busy && 'opacity-60')}>
        {shown.length === 0 && <li className="px-4 py-10 text-center text-sm text-muted-foreground">Không có chương trình nào khớp bộ lọc.</li>}
        {shown.map((r) => {
          const index = rows.indexOf(r)
          return (
            <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 md:flex-nowrap">
              <Link href={`/admin/tour-doan/${r.slug}`} className="flex min-w-0 flex-1 basis-full items-center gap-4 md:basis-auto">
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
                  <span className="mt-0.5 block text-xs text-muted-foreground">{r.duration} · {r.region} · {r.audiences.join(', ')}</span>
                  {r.clientName && <span className="mt-0.5 block text-xs text-muted-foreground">Khách thật: {r.clientName}</span>}
                  <span className={cn('mt-1.5 inline-block rounded-full px-2.5 py-0.5 text-xs font-medium', STATE_LABEL[r.state].className)}>{STATE_LABEL[r.state].label}</span>
                </span>
              </Link>
              <div className="ml-auto flex shrink-0 items-center gap-1">
                {canPublish && r.state !== 'draft' && (
                  <button type="button" disabled={busy} title={r.onWeb ? 'Ẩn khỏi web' : 'Hiện lại trên web'} aria-label={r.onWeb ? `Ẩn ${r.title} khỏi web` : `Hiện lại ${r.title}`} onClick={() => run(() => setProgramVisibleAction(r.id, !r.onWeb))} className={ICON_BUTTON}>
                    {r.onWeb ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                  </button>
                )}
                {pinnedMode && canUpdate && (
                  <button type="button" disabled={busy} aria-pressed={r.featured} title={r.featured ? 'Bỏ ghim khỏi trang Tour thiết kế' : 'Ghim lên trang Tour thiết kế'} aria-label={r.featured ? `Bỏ ghim ${r.title}` : `Ghim ${r.title}`} onClick={() => run(() => pinProgramAction(r.id, !r.featured))} className={cn(ICON_BUTTON, r.featured && 'text-mv-journey-blue')}>
                    <Pin className={cn('size-4', r.featured && 'fill-current')} />
                  </button>
                )}
                {canUpdate && (
                  <>
                    <button type="button" disabled={busy || filtered || index === 0} title={filtered ? 'Bỏ bộ lọc để đổi thứ tự' : 'Đưa lên'} aria-label={`Đưa ${r.title} lên`} onClick={() => run(() => moveProgramAction(r.id, -1))} className={ICON_BUTTON}>
                      <ArrowUp className="size-4" />
                    </button>
                    <button type="button" disabled={busy || filtered || index === rows.length - 1} title={filtered ? 'Bỏ bộ lọc để đổi thứ tự' : 'Đưa xuống'} aria-label={`Đưa ${r.title} xuống`} onClick={() => run(() => moveProgramAction(r.id, 1))} className={ICON_BUTTON}>
                      <ArrowDown className="size-4" />
                    </button>
                    <Link href={`/admin/tour-doan/new?tu=${r.slug}`} title="Nhân bản" aria-label={`Nhân bản ${r.title}`} className={ICON_BUTTON}>
                      <Copy className="size-4" />
                    </Link>
                  </>
                )}
                {r.onWeb && (
                  <a href={sampleProgramPath(r.slug)} target="_blank" rel="noopener noreferrer" title="Xem trên web" aria-label={`Xem ${r.title} trên web`} className={ICON_BUTTON}>
                    <ExternalLink className="size-4" />
                  </a>
                )}
                {canUpdate && (canPublish || !r.onWeb) && <TrashRowButton kind="tour-doan" id={r.id} name={r.title} noun="chương trình" live={r.onWeb} action={removeProgramAction} />}
                <Link href={`/admin/tour-doan/${r.slug}`} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-semibold text-foreground hover:bg-secondary">
                  <Pencil className="size-3.5" /> {canUpdate ? 'Sửa' : 'Xem'}
                </Link>
              </div>
            </li>
          )
        })}
      </ul>

      <p className="text-xs text-muted-foreground">
        Tiêu đề, bộ lọc, biểu mẫu của trang danh sách và cách chọn &quot;Mẫu hành trình&quot;:{' '}
        <Link href="/admin/noi-dung/chuong-trinh-mau" className="text-mv-journey-blue hover:underline">Nội dung trang → Chương trình mẫu tour đoàn</Link>.
      </p>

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
