'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AlertCircle, Check, CheckCircle2, Copy, ExternalLink, Plus, Trash2 } from 'lucide-react'
import { MVButton } from '@/components/mv/mv-button'
import { SchemaField, type FieldErrors } from '@/components/admin/content-editor/schema-form'
import { STATE_LABEL } from '@/components/admin/custom-tours/program-list'
import { publishProgramsAction, removeProgramAction, saveProgramAction } from '@/app/admin/tour-doan/actions'
import { stableStringify } from '@/lib/cms/page-draft'
import { programFingerprint, type LiveState } from '@/lib/custom-tour/program-ops'
import { programSchema, SAMPLE_PROGRAM_AUDIENCES, sampleProgramPath, type SampleProgram } from '@/lib/custom-tour/sample-programs-content'
import { addTransport, hasTransport } from '@/lib/custom-tour/transport-text'
import { TRANSPORT_LABELS } from '@/lib/group-tours/derive'
import { cn } from '@/lib/utils'

type Field = Exclude<keyof SampleProgram, 'slug' | 'show' | 'featured' | 'audiences'>
type Group = { id: string; title: string; hint?: string; columns?: boolean; fields: [Field, string][] }

const GROUPS: Group[] = [
  {
    id: 'thong-tin', title: 'Thông tin chung', columns: true,
    fields: [
      ['title', 'Tên chương trình'], ['subtitle', 'Dòng phụ dưới tên'], ['route', 'Tuyến điểm (vd: Hải Phòng – Cát Bà)'], ['region', 'Vùng'],
      ['duration', 'Thời lượng (vd: 2 ngày 1 đêm)'], ['days', 'Số ngày (dùng cho bộ lọc)'], ['departFrom', 'Khởi hành từ'], ['transport', 'Phương tiện'],
      ['stay', 'Lưu trú'], ['groupSize', 'Quy mô đoàn (để trống được)'],
    ],
  },
  { id: 'gioi-thieu', title: 'Giới thiệu và chủ đề', fields: [['summary', 'Đoạn giới thiệu'], ['themes', 'Nhãn chủ đề, vd Team Building (tối đa 6)']] },
  { id: 'anh', title: 'Ảnh', hint: 'Chỉ dùng ảnh chụp đúng nơi trong chương trình, không lộ tên công ty khách.', fields: [['image', 'Ảnh bìa'], ['gallery', 'Ảnh trong trang chi tiết (tối đa 12)']] },
  { id: 'diem-nhan', title: 'Điểm nhấn', fields: [['highlights', 'Điểm nhấn (tối đa 6)']] },
  { id: 'lich-trinh', title: 'Lịch trình', fields: [['itinerary', 'Ngày']] },
  { id: 'dich-vu', title: 'Dịch vụ và ghi chú', fields: [['includes', 'Bao gồm'], ['excludes', 'Không bao gồm'], ['options', 'Phương án thêm'], ['notes', 'Ghi chú']] },
]

export function ProgramEditor({ slug, initial, state, onWeb, canUpdate, canPublish }: {
  /** null = programme not saved yet. */
  slug: string | null
  initial: SampleProgram
  state: LiveState
  onWeb: boolean
  canUpdate: boolean
  canPublish: boolean
}) {
  const router = useRouter()
  const [value, setValue] = useState(initial)
  /** What is stored now: the starting point for "changed?" and for spotting a colleague's save. */
  const [baseline, setBaseline] = useState(initial)
  const [errors, setErrors] = useState<FieldErrors>(new Map())
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, startTransition] = useTransition()
  const dirty = !slug || stableStringify(value) !== stableStringify(baseline)
  const set = (field: keyof SampleProgram, next: unknown) => setValue((v) => ({ ...v, [field]: next }) as SampleProgram)

  const submit = (publish: boolean) =>
    startTransition(async () => {
      setMessage(null)
      let savedSlug = slug
      if (dirty) {
        const saved = await saveProgramAction(slug, value, programFingerprint(baseline))
        if (!saved.ok) {
          setErrors(new Map((saved.errors ?? []).map((e) => [e.path, e.message])))
          setMessage({ ok: false, text: saved.message })
          return
        }
        if (saved.program) {
          savedSlug = saved.program.slug
          setValue(saved.program)
          setBaseline(saved.program)
        }
        setErrors(new Map())
        setMessage({ ok: true, text: saved.message })
      }
      if (publish) {
        const result = await publishProgramsAction()
        setMessage({ ok: result.ok, text: result.message })
      }
      if (savedSlug && savedSlug !== slug) router.replace(`/admin/tour-doan/${savedSlug}`)
      else router.refresh()
    })

  const remove = () =>
    startTransition(async () => {
      if (!slug) return
      const result = await removeProgramAction(slug)
      if (result.ok) router.push('/admin/tour-doan')
      else setMessage({ ok: false, text: result.message })
    })

  const audiencesError = errors.get('audiences')
  return (
    <div className="max-w-4xl space-y-5 pb-28">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <Link href="/admin/tour-doan" className="text-xs text-muted-foreground hover:underline">← Tour đoàn thiết kế riêng</Link>
          <h1 className="mt-1 font-display text-2xl font-bold text-foreground">{slug ? value.title || 'Chưa đặt tên' : 'Thêm chương trình'}</h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-medium', STATE_LABEL[state].className)}>{STATE_LABEL[state].label}</span>
            {slug ? sampleProgramPath(slug) : 'Địa chỉ trang tự tạo từ tên khi lưu lần đầu.'}
          </p>
        </div>
        {slug && (
          <div className="flex gap-4 text-sm">
            {canUpdate && <Link href={`/admin/tour-doan/new?tu=${slug}`} className="inline-flex items-center gap-1.5 text-mv-journey-blue hover:underline"><Copy className="size-4" /> Nhân bản</Link>}
            {onWeb && <a href={sampleProgramPath(slug)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-mv-journey-blue hover:underline">Xem trên web <ExternalLink className="size-4" /></a>}
          </div>
        )}
      </div>

      <p className="rounded-lg bg-amber-50 px-3.5 py-3 text-sm text-amber-900">
        Không ghi giá, tên công ty khách, ngày đi cụ thể, số hiệu chuyến bay hay tên khách sạn, nhà hàng đối tác. Nút &quot;{canPublish ? 'Đưa lên web' : 'Gửi duyệt'}&quot; gửi luôn các thay đổi nháp khác trong danh sách, nếu có.
      </p>

      <nav aria-label="Các phần của chương trình" className="flex flex-wrap gap-2">
        {GROUPS.map((g) => (
          <a key={g.id} href={`#${g.id}`} className="rounded-full border border-border bg-card px-3 py-1.5 text-sm text-foreground hover:bg-secondary">{g.title}</a>
        ))}
      </nav>

      {GROUPS.map((g) => (
        <section key={g.id} id={g.id} className="scroll-mt-20 rounded-xl border border-border bg-card p-4 sm:p-5">
          <h2 className="font-display text-lg font-semibold text-foreground">{g.title}</h2>
          {g.hint && <p className="mt-0.5 text-sm text-muted-foreground">{g.hint}</p>}
          <div className={cn('mt-4 space-y-4', g.columns && 'grid gap-4 space-y-0 sm:grid-cols-2')}>
            {g.fields.map(([field, label]) => (
              <SchemaField key={field} schema={programSchema.shape[field]} value={value[field]} onChange={(v) => set(field, v)} path={[field]} label={label} errors={errors} readOnly={!canUpdate} />
            ))}
          </div>
          {g.id === 'thong-tin' && (
            <div className="mt-4 space-y-4">
              {canUpdate && (
                <div role="group" aria-label="Thêm nhanh phương tiện">
                  <p className="mb-1.5 text-sm font-medium text-foreground">Thêm nhanh vào ô Phương tiện</p>
                  <div className="flex flex-wrap gap-2">
                    {Object.values(TRANSPORT_LABELS).map((label) => (
                      <button key={label} type="button" disabled={hasTransport(value.transport, label)} onClick={() => set('transport', addTransport(value.transport, label))} className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-3 py-1.5 text-sm text-foreground hover:bg-secondary disabled:border-emerald-200 disabled:bg-emerald-50 disabled:text-emerald-800">
                        {hasTransport(value.transport, label) ? <Check className="size-3.5" /> : <Plus className="size-3.5" />} {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <fieldset>
                <legend className="mb-1.5 text-sm font-medium text-foreground">Nhóm khách</legend>
                <div className="flex flex-wrap gap-x-5 gap-y-2">
                  {SAMPLE_PROGRAM_AUDIENCES.map((a) => (
                    <label key={a} className="flex items-center gap-2 text-sm text-foreground">
                      <input type="checkbox" className="size-4" disabled={!canUpdate} checked={value.audiences.includes(a)} onChange={(e) => set('audiences', SAMPLE_PROGRAM_AUDIENCES.filter((x) => (x === a ? e.target.checked : value.audiences.includes(x))))} />
                      {a}
                    </label>
                  ))}
                </div>
                {audiencesError && <p className="mt-1 text-xs text-destructive">Chọn ít nhất một nhóm khách.</p>}
              </fieldset>
              <label className="flex items-center gap-2 text-sm font-medium text-foreground">
                <input type="checkbox" className="size-4" disabled={!canUpdate} checked={value.show} onChange={(e) => set('show', e.target.checked)} />
                Hiện trên web
              </label>
            </div>
          )}
        </section>
      ))}

      {slug && canUpdate && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          {confirmDelete ? (
            <>
              <span className="text-foreground">Xóa hẳn chương trình này? Nếu chỉ muốn tạm cất, hãy bỏ chọn &quot;Hiện trên web&quot;.</span>
              <MVButton type="button" size="sm" variant="danger" loading={busy} onClick={remove}>Xóa</MVButton>
              <MVButton type="button" size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>Không xóa</MVButton>
            </>
          ) : (
            <button type="button" onClick={() => setConfirmDelete(true)} className="inline-flex items-center gap-1.5 text-destructive hover:underline"><Trash2 className="size-4" /> Xóa chương trình</button>
          )}
        </div>
      )}

      {canUpdate && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background/95 backdrop-blur lg:left-64">
          <div className="flex max-w-4xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
            {message ? (
              <p role="status" className={cn('flex items-center gap-1.5 text-sm', message.ok ? 'text-emerald-700' : 'text-destructive')}>
                {message.ok ? <CheckCircle2 className="size-4" /> : <AlertCircle className="size-4" />} {message.text}
              </p>
            ) : (
              dirty && slug && <p className="text-sm text-muted-foreground">Có thay đổi chưa lưu.</p>
            )}
            <div className="ml-auto flex gap-2">
              <MVButton type="button" variant="outline" size="sm" loading={busy} disabled={!dirty} onClick={() => submit(false)}>Lưu nháp</MVButton>
              <MVButton type="button" size="sm" loading={busy} disabled={!dirty && state !== 'pending'} onClick={() => submit(true)}>{canPublish ? 'Đưa lên web' : 'Gửi duyệt'}</MVButton>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
