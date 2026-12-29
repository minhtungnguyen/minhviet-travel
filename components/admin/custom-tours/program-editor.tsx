'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AlertCircle, CheckCircle2, Copy, ExternalLink, Eye, EyeOff, Trash2 } from 'lucide-react'
import { MVButton } from '@/components/mv/mv-button'
import type { FieldErrors } from '@/components/admin/content-editor/schema-form'
import { ProgramFields } from '@/components/admin/custom-tours/program-fields'
import { STATE_LABEL } from '@/components/admin/custom-tours/program-list'
import { publishProgramAction, removeProgramAction, saveProgramAction, setProgramVisibleAction } from '@/app/admin/tour-doan/actions'
import { stableStringify } from '@/lib/cms/page-draft'
import type { LiveState } from '@/lib/custom-tour/program-ops'
import { sampleProgramPath, type ProgramContent, type SampleProgram } from '@/lib/custom-tour/sample-programs-content'
import { cn } from '@/lib/utils'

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
  const set = (field: keyof ProgramContent, next: unknown) => setValue((v) => ({ ...v, [field]: next }) as SampleProgram)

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

      <ProgramFields value={value} onChange={set} errors={errors} readOnly={!canUpdate} clientName={clientName} onClientName={setClientName} />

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
