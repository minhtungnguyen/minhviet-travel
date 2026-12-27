'use client'

import { useMemo, useState, useTransition } from 'react'
import { optimizedSrc } from '@/lib/media/optimized-image'
import Link from 'next/link'
import { AlertCircle, ArrowDown, ArrowUp, CheckCircle2, Copy, ExternalLink, ImageIcon, Pencil, Pin, Plus, Search } from 'lucide-react'
import { MVButton } from '@/components/mv/mv-button'
import { moveProgramAction, publishProgramsAction, toggleProgramAction } from '@/app/admin/tour-doan/actions'
import type { SaveResult } from '@/app/admin/noi-dung/actions'
import type { LiveState } from '@/lib/custom-tour/program-ops'
import { SAMPLE_PROGRAM_AUDIENCES, SAMPLE_PROGRAM_REGIONS, SAMPLE_PROGRAMS_PATH, sampleProgramPath, type SampleProgram } from '@/lib/custom-tour/sample-programs-content'
import { cn } from '@/lib/utils'

export type ProgramRow = Pick<SampleProgram, 'slug' | 'title' | 'route' | 'duration' | 'days' | 'region' | 'audiences' | 'show' | 'featured'> & {
  image: string
  state: LiveState
  onWeb: boolean
}

export const STATE_LABEL: Record<LiveState, { label: string; className: string }> = {
  live: { label: 'Đang hiện', className: 'bg-success/15 text-success' },
  hidden: { label: 'Đang ẩn', className: 'bg-muted text-muted-foreground' },
  pending: { label: 'Chưa đưa lên web', className: 'bg-amber-100 text-amber-900' },
}

const SELECT = 'h-10 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-sm text-foreground sm:flex-none'
const ICON_BUTTON = 'grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-30'
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase()

export function ProgramList({ rows, pinnedMode, pending, canUpdate, canPublish }: {
  rows: ProgramRow[]
  /** "Mẫu hành trình" picks pinned programmes; in random mode the pin has no effect, so it is not shown. */
  pinnedMode: boolean
  pending: boolean
  canUpdate: boolean
  canPublish: boolean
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
        (!q || plain(`${r.title} ${r.route}`).includes(q)) &&
        (!region || r.region === region) &&
        (!audience || (r.audiences as string[]).includes(audience)) &&
        (!status || (status === 'show' ? r.show : status === 'hide' ? !r.show : r.state === 'pending')),
    )
  }, [rows, query, region, audience, status])

  const run = (action: () => Promise<SaveResult>) =>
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
            {rows.length} chương trình mẫu, {rows.filter((r) => r.show).length} chương trình bật hiển thị. Không ghi giá: khách nhận báo giá theo đoàn.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={SAMPLE_PROGRAMS_PATH} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-background px-4 text-sm font-semibold text-foreground hover:bg-secondary">
            <ExternalLink className="size-4" /> Xem trên web
          </a>
          {canUpdate && (
            <Link href="/admin/tour-doan/new" className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-deep">
              <Plus className="size-4" /> Thêm chương trình
            </Link>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <label className="relative min-w-full flex-1 sm:min-w-56">
          <span className="sr-only">Tìm chương trình</span>
          <Search className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm theo tên hoặc điểm đến" className="h-10 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm" />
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
          <option value="show">Bật hiển thị</option>
          <option value="hide">Tắt hiển thị</option>
          <option value="pending">Chưa đưa lên web</option>
        </select>
      </div>

      <ul className={cn('divide-y divide-border overflow-hidden rounded-xl border border-border bg-card', busy && 'opacity-60')}>
        {shown.length === 0 && <li className="px-4 py-10 text-center text-sm text-muted-foreground">Không có chương trình nào khớp bộ lọc.</li>}
        {shown.map((r) => {
          const index = rows.indexOf(r)
          return (
            <li key={r.slug} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 md:flex-nowrap">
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
                  <span className={cn('mt-1.5 inline-block rounded-full px-2.5 py-0.5 text-xs font-medium', STATE_LABEL[r.state].className)}>{STATE_LABEL[r.state].label}</span>
                </span>
              </Link>
              <div className="ml-auto flex shrink-0 items-center gap-1">
                <label className="mr-2 flex items-center gap-2 text-sm text-foreground">
                  <input type="checkbox" className="size-4" checked={r.show} disabled={!canUpdate || busy} onChange={(e) => run(() => toggleProgramAction(r.slug, 'show', e.target.checked))} />
                  Hiện
                </label>
                {pinnedMode && canUpdate && (
                  <button type="button" disabled={busy} aria-pressed={r.featured} title={r.featured ? 'Bỏ ghim khỏi trang Tour thiết kế' : 'Ghim lên trang Tour thiết kế'} aria-label={r.featured ? `Bỏ ghim ${r.title}` : `Ghim ${r.title}`} onClick={() => run(() => toggleProgramAction(r.slug, 'featured', !r.featured))} className={cn(ICON_BUTTON, r.featured && 'text-mv-journey-blue')}>
                    <Pin className={cn('size-4', r.featured && 'fill-current')} />
                  </button>
                )}
                {canUpdate && (
                  <>
                    <button type="button" disabled={busy || filtered || index === 0} title={filtered ? 'Bỏ bộ lọc để đổi thứ tự' : 'Đưa lên'} aria-label={`Đưa ${r.title} lên`} onClick={() => run(() => moveProgramAction(r.slug, -1))} className={ICON_BUTTON}>
                      <ArrowUp className="size-4" />
                    </button>
                    <button type="button" disabled={busy || filtered || index === rows.length - 1} title={filtered ? 'Bỏ bộ lọc để đổi thứ tự' : 'Đưa xuống'} aria-label={`Đưa ${r.title} xuống`} onClick={() => run(() => moveProgramAction(r.slug, 1))} className={ICON_BUTTON}>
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

      {canUpdate && (pending || message) && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background/95 backdrop-blur lg:left-64">
          <div className="flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
            {message && !message.ok ? (
              <p role="alert" className="flex items-center gap-1.5 text-sm text-destructive"><AlertCircle className="size-4" /> {message.text}</p>
            ) : pending ? (
              <p className="text-sm text-foreground">Có thay đổi chưa đưa lên web. Khách vẫn thấy bản cũ.</p>
            ) : (
              <p role="status" className="flex items-center gap-1.5 text-sm text-emerald-700"><CheckCircle2 className="size-4" /> {message?.text}</p>
            )}
            {pending && (
              <MVButton type="button" size="sm" className="ml-auto" loading={busy} onClick={() => run(publishProgramsAction)}>
                {canPublish ? 'Đưa lên web' : 'Gửi duyệt'}
              </MVButton>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
