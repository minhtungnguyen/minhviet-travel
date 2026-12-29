'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AlertCircle, Check, CheckCircle2, Copy, ExternalLink, Eye, EyeOff, Plus, Trash2 } from 'lucide-react'
import { MVButton } from '@/components/mv/mv-button'
import { SchemaField, type FieldErrors } from '@/components/admin/content-editor/schema-form'
import { STATE_LABEL } from '@/components/admin/custom-tours/program-list'
import { publishProgramAction, removeProgramAction, saveProgramAction, setProgramVisibleAction } from '@/app/admin/tour-doan/actions'
import { stableStringify } from '@/lib/cms/page-draft'
import type { LiveState } from '@/lib/custom-tour/program-ops'
import { DEFAULT_PROGRAM_TABS, programFit, programSchema, SAMPLE_PROGRAM_AUDIENCES, sampleProgramPath, type SampleProgram } from '@/lib/custom-tour/sample-programs-content'
import { addTransport, hasTransport } from '@/lib/custom-tour/transport-text'
import { TRANSPORT_LABELS } from '@/lib/group-tours/derive'
import { cn } from '@/lib/utils'

type Field = Exclude<keyof SampleProgram, 'slug' | 'show' | 'featured' | 'audiences' | 'referencePrice' | 'referencePriceNote'>
type Group = { id: string; title: string; hint?: string; columns?: boolean; fields: [Field, string][] }

const GROUPS: Group[] = [
  {
    id: 'thong-tin', title: 'Thông tin chung', columns: true,
    fields: [
      ['title', 'Tên chương trình'], ['subtitle', 'Dòng phụ dưới tên'], ['route', 'Tuyến điểm (vd: Hải Phòng – Cát Bà)'], ['region', 'Vùng'],
      ['duration', 'Thời lượng (vd: 2 ngày 1 đêm)'], ['days', 'Số ngày (dùng cho bộ lọc)'], ['departFrom', 'Khởi hành từ'], ['transport', 'Phương tiện'],
      ['stay', 'Lưu trú'], ['groupSize', 'Quy mô đoàn, vd: Nhóm doanh nghiệp 40 khách, Nhóm 3 gia đình (để trống được)'],
    ],
  },
  { id: 'gioi-thieu', title: 'Giới thiệu và chủ đề', fields: [['summary', 'Đoạn giới thiệu'], ['themes', 'Nhãn chủ đề, vd Team Building (tối đa 6)']] },
  { id: 'anh', title: 'Ảnh', hint: 'Chỉ dùng ảnh chụp đúng nơi trong chương trình, không lộ tên công ty khách.', fields: [['image', 'Ảnh bìa'], ['gallery', 'Ảnh trong trang chi tiết (tối đa 12)']] },
  { id: 'diem-nhan', title: 'Điểm nhấn', fields: [['highlights', 'Điểm nhấn (tối đa 6)']] },
  { id: 'lich-trinh', title: 'Lịch trình', hint: 'Ngày hay buổi nào đoàn được chọn 1 trong 2: thêm 2 đến 4 mục vào phần "Lựa chọn" của dòng đó. Không có thì để trống.', fields: [['itinerary', 'Ngày']] },
  { id: 'dich-vu', title: 'Dịch vụ và ghi chú', fields: [['includes', 'Bao gồm'], ['excludes', 'Không bao gồm'], ['options', 'Phương án cho cả chương trình (vd hai kịch bản gala)'], ['notes', 'Ghi chú']] },
]

const FIT_NOTE = {
  both: `Hiện ở cả ba tab "${DEFAULT_PROGRAM_TABS.family}", "${DEFAULT_PROGRAM_TABS.company}" và "${DEFAULT_PROGRAM_TABS.both}".`,
  family: `Chỉ hiện ở tab "${DEFAULT_PROGRAM_TABS.family}".`,
  company: `Chỉ hiện ở tab "${DEFAULT_PROGRAM_TABS.company}".`,
  other: `Chỉ hiện ở tab "${DEFAULT_PROGRAM_TABS.all}".`,
} as const
const INPUT = 'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground disabled:opacity-60'

export function ProgramEditor({ id, version: initialVersion, initial, initialClientName, state, onWeb, canUpdate, canPublish }: {
  /** null = programme not saved yet. */
  id: string | null
  /** draft_version the form was opened with: stops one person overwriting another. */
  version: number
  initial: SampleProgram
  initialClientName: string
  state: LiveState
  onWeb: boolean
  canUpdate: boolean
  canPublish: boolean
}) {
  const router = useRouter()
  const [value, setValue] = useState(initial)
  const [clientName, setClientName] = useState(initialClientName)
  /** What is stored now: the starting point for "changed?". */
  const [baseline, setBaseline] = useState({ value: initial, clientName: initialClientName })
  const [version, setVersion] = useState(initialVersion)
  const [errors, setErrors] = useState<FieldErrors>(new Map())
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, startTransition] = useTransition()
  const slug = id ? initial.slug : null
  const dirty = !id || clientName !== baseline.clientName || stableStringify(value) !== stableStringify(baseline.value)
  const set = (field: keyof SampleProgram, next: unknown) => setValue((v) => ({ ...v, [field]: next }) as SampleProgram)

  const submit = (publish: boolean) =>
    startTransition(async () => {
      setMessage(null)
      let current = { id, version }
      let newSlug: string | undefined
      if (dirty) {
        const saved = await saveProgramAction(id, value, clientName, version)
        if (!saved.ok) {
          setErrors(new Map((saved.errors ?? []).map((e) => [e.path, e.message])))
          setMessage({ ok: false, text: saved.message })
          return
        }
        current = { id: saved.id ?? id, version: saved.version ?? version }
        newSlug = saved.slug
        setVersion(current.version)
        setBaseline({ value, clientName })
        setErrors(new Map())
        setMessage({ ok: true, text: saved.message })
      }
      if (publish && current.id) {
        const result = await publishProgramAction(current.id, current.version)
        setMessage({ ok: result.ok, text: result.message })
      }
      if (newSlug) router.replace(`/admin/tour-doan/${newSlug}`)
      else router.refresh()
    })

  const toggleVisible = () =>
    startTransition(async () => {
      if (!id) return
      const result = await setProgramVisibleAction(id, !onWeb)
      setMessage({ ok: result.ok, text: result.message })
      router.refresh()
    })

  const remove = () =>
    startTransition(async () => {
      if (!id) return
      const result = await removeProgramAction(id)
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
          <div className="flex flex-wrap gap-4 text-sm">
            {canPublish && state !== 'draft' && (
              <button type="button" disabled={busy} onClick={toggleVisible} className="inline-flex items-center gap-1.5 text-mv-journey-blue hover:underline">
                {onWeb ? <EyeOff className="size-4" /> : <Eye className="size-4" />} {onWeb ? 'Ẩn khỏi web' : 'Hiện lại trên web'}
              </button>
            )}
            {canUpdate && <Link href={`/admin/tour-doan/new?tu=${slug}`} className="inline-flex items-center gap-1.5 text-mv-journey-blue hover:underline"><Copy className="size-4" /> Nhân bản</Link>}
            {onWeb && <a href={sampleProgramPath(slug)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-mv-journey-blue hover:underline">Xem trên web <ExternalLink className="size-4" /></a>}
          </div>
        )}
      </div>

      <p className="rounded-lg bg-amber-50 px-3.5 py-3 text-sm text-amber-900">
        Không ghi giá, tên công ty khách, ngày đi cụ thể, số hiệu chuyến bay hay tên khách sạn, nhà hàng đối tác. Giá chỉ điền ở ô Giá tham khảo. {canPublish ? 'Nút "Đăng" chỉ đưa chương trình này lên web.' : 'Lưu nháp xong, người có quyền đăng sẽ thấy ở mục chờ đăng.'}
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
                <p className="mt-1.5 text-xs text-muted-foreground">{FIT_NOTE[programFit(value.audiences)]}</p>
                {audiencesError && <p className="mt-1 text-xs text-destructive">Chọn ít nhất một nhóm khách.</p>}
              </fieldset>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-medium text-foreground">
                  <span className="mb-1.5 block">Giá tham khảo, đồng/khách (để trống = web ghi &quot;Báo giá theo đoàn&quot;)</span>
                  <input
                    inputMode="numeric"
                    className={INPUT}
                    disabled={!canUpdate}
                    placeholder="vd 2.350.000"
                    value={value.referencePrice ? value.referencePrice.toLocaleString('vi-VN') : ''}
                    onChange={(e) => set('referencePrice', Number(e.target.value.replace(/\D/g, '').slice(0, 12)) || null)}
                  />
                  {errors.get('referencePrice') && <span className="mt-1 block text-xs font-normal text-destructive">{errors.get('referencePrice')}</span>}
                </label>
                <label className="block text-sm font-medium text-foreground">
                  <span className="mb-1.5 block">Ghi chú cạnh giá (vd: đoàn 40 khách, áp dụng năm 2027)</span>
                  <input className={INPUT} maxLength={120} disabled={!canUpdate} value={value.referencePriceNote ?? ''} onChange={(e) => set('referencePriceNote', e.target.value)} />
                </label>
              </div>
              <label className="block rounded-lg border border-dashed border-border bg-secondary/40 p-3 text-sm font-medium text-foreground">
                <span className="mb-1.5 block">Khách thật (chỉ nội bộ xem, không bao giờ lên web)</span>
                <input className={INPUT} maxLength={200} disabled={!canUpdate} placeholder="vd tên công ty, ngày đi" value={clientName} onChange={(e) => setClientName(e.target.value)} />
              </label>
            </div>
          )}
        </section>
      ))}

      {slug && canUpdate && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          {confirmDelete ? (
            <>
              <span className="text-foreground">Chuyển chương trình này vào Thùng rác? Nếu chỉ muốn tạm cất, hãy bấm &quot;Ẩn khỏi web&quot;.</span>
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
              {canPublish && <MVButton type="button" size="sm" loading={busy} disabled={!dirty && state === 'live'} onClick={() => submit(true)}>Đăng</MVButton>}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
