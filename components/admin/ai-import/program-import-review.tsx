'use client'

import Link from 'next/link'
import { useState } from 'react'
import { CheckCircle2, ExternalLink, RotateCcw, ShieldCheck, XCircle } from 'lucide-react'
import { MVButton } from '@/components/mv/mv-button'
import type { FieldErrors } from '@/components/admin/content-editor/schema-form'
import { ProgramFields } from '@/components/admin/custom-tours/program-fields'
import type { AiImportActionResult } from '@/app/admin/nhap-ai/actions'
import { importProgramAction, rejectProgramAction, saveProgramReviewAction } from '@/app/admin/nhap-ai/program-actions'
import type { ProgramFlag } from '@/lib/ai-import/custom-tours/checks'
import { flagsForProgram, programGate } from '@/lib/ai-import/custom-tours/decide'
import { flagKind, isTickable } from '@/lib/ai-import/group-tours/checks'
import type { AiImportItem } from '@/lib/ai-import/item-model'
import { flagKey, type AiImportJob } from '@/lib/ai-import/job-model'
import type { ProgramContent } from '@/lib/custom-tour/sample-programs-content'
import { REASON_MIN } from '@/lib/pipelines/evaluate'

export type ProgramReviewRights = {
  editable: boolean
  /** Migration 0079 is on the server. */
  ready: boolean
  blockedSelf: boolean
  canCreate: boolean
  canRetry: boolean
}

type Edited = { content: ProgramContent; clientName: string }
const FIELD = 'w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary'

const mustFix = (f: ProgramFlag) => flagKind(f) === 'leak' || flagKind(f) === 'missing'

function Flags({ flags, acked, editable, onToggle }: { flags: ProgramFlag[]; acked: Set<string>; editable: boolean; onToggle: (keys: string[], on: boolean) => void }) {
  const fix = flags.filter(mustFix)
  const look = flags.filter(isTickable)
  const info = flags.filter((f) => !mustFix(f) && !isTickable(f))
  const allOn = look.every((f) => acked.has(flagKey(f)))
  return (
    <div className="space-y-4 text-sm">
      {fix.length > 0 && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-900">
          <h3 className="font-semibold">Phải sửa trước khi nhập ({fix.length})</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {fix.map((f) => <li key={`${f.path}${flagKey(f)}`}><b>{f.field}:</b> {f.message}</li>)}
          </ul>
          <p className="mt-2 text-xs">Ô cần sửa có dòng đỏ ngay bên dưới, trong phần nội dung.</p>
        </div>
      )}
      {look.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-950">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">So với file gốc rồi đánh dấu ({look.length})</h3>
            {editable && look.length > 1 && (
              <button type="button" className="text-xs font-semibold underline" onClick={() => onToggle(look.map(flagKey), !allOn)}>
                {allOn ? 'Bỏ đánh dấu tất cả' : 'Đã đối chiếu tất cả'}
              </button>
            )}
          </div>
          <ul className="mt-2 space-y-1.5">
            {look.map((f) => {
              const key = flagKey(f)
              return (
                <li key={`${f.path}${key}`}>
                  <label className="flex items-start gap-2.5">
                    <input type="checkbox" className="mt-0.5 size-4 shrink-0" disabled={!editable} checked={acked.has(key)} onChange={(e) => onToggle([key], e.target.checked)} />
                    <span><b>{f.field}:</b> {f.message}</span>
                  </label>
                </li>
              )
            })}
          </ul>
        </div>
      )}
      {info.length > 0 && (
        <ul className="space-y-1 text-muted-foreground">
          {info.map((f) => <li key={`${f.path}${flagKey(f)}`}><b className="text-foreground">{f.field}:</b> {f.message}</li>)}
        </ul>
      )}
    </div>
  )
}

function Outcome({ item }: { item: AiImportItem }) {
  if (item.status === 'imported') {
    return (
      <p className="flex flex-wrap items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
        <CheckCircle2 className="size-5" /> Đã tạo bản nháp, chưa lên web.
        {item.targetProgramId ? (
          <Link href={`/admin/tour-doan/${item.targetProgramId}`} className="inline-flex items-center gap-1 font-semibold underline">Thêm ảnh, giá tham khảo và đăng <ExternalLink className="size-3.5" /></Link>
        ) : (
          <span>Chương trình này đã bị xóa.</span>
        )}
        {item.verifyStatus === 'mismatch' && <b className="text-red-700">Nội dung lưu được khác bản đã duyệt, mở ra đọc lại giúp.</b>}
      </p>
    )
  }
  if (item.status === 'rejected') return <p className="rounded-xl border border-border bg-secondary/50 p-4 text-sm">Đã từ chối: {item.note}</p>
  if (item.status === 'importing') return <p className="rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900">Đang nhập. Nếu quá 10 phút không xong thì bấm nhập lại.</p>
  return <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">Lần nhập trước bị lỗi: {item.error}</p>
}

function Reject({ pending, onReject }: { pending: boolean; onReject: (note: string) => void }) {
  const [note, setNote] = useState('')
  return (
    <details className="basis-full text-sm">
      <summary className="w-fit cursor-pointer font-medium text-destructive">Từ chối bản nháp này</summary>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <label className="min-w-64 flex-1 space-y-1">
          <span className="font-medium">Lý do (bắt buộc)</span>
          <input className={FIELD} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        <MVButton type="button" variant="danger" size="sm" loading={pending} disabled={note.trim().length < REASON_MIN} onClick={() => onReject(note)}>
          <XCircle /> Từ chối
        </MVButton>
      </div>
    </details>
  )
}

/**
 * Review page of a "Tour thiết kế riêng" file: what the machine found on top,
 * then the same form as Admin → Tour đoàn thiết kế riêng to correct it.
 */
export function ProgramImportReview({ job, items, rights, pending, run, onRerun, children }: {
  job: AiImportJob
  items: AiImportItem[]
  rights: ProgramReviewRights
  pending: boolean
  run: (action: () => Promise<AiImportActionResult>) => void
  onRerun: () => void
  /** Result of the last action, shown next to the buttons. */
  children?: React.ReactNode
}) {
  const checks = job.programChecks!
  const [programs, setPrograms] = useState<Edited[]>(() => checks.rawItems.map(({ content, clientName }) => ({ content, clientName })))
  const [acked, setAcked] = useState<Set<string>>(() => new Set(job.options.acknowledged))
  const [hiddenNames, setHiddenNames] = useState(job.options.hiddenNames.join(', '))
  const [dirty, setDirty] = useState(false)

  const edit = (index: number, patch: Partial<Edited>) => {
    setPrograms((all) => all.map((p, i) => (i === index ? { ...p, ...patch } : p)))
    setDirty(true)
  }
  const toggle = (keys: string[], on: boolean) => {
    setAcked((prev) => new Set(on ? [...prev, ...keys] : [...prev].filter((k) => !keys.includes(k))))
    setDirty(true)
  }
  const save = () =>
    run(async () => {
      const result = await saveProgramReviewAction(job.id, { programs, acknowledged: [...acked], hiddenNames })
      if (result.ok) setDirty(false)
      return result
    })

  const itemOf = (index: number) => items.find((i) => i.index === index) ?? null
  const locked = (index: number) => ['imported', 'importing'].includes(itemOf(index)?.status ?? '')
  const blocked = !rights.ready
    ? 'Cần chạy SQL 0079 trên máy chủ trước khi nhập.'
    : rights.blockedSelf
      ? 'Bạn đã tải file này lên nên cần người duyệt khác nhập.'
      : !rights.canCreate
        ? 'Bạn chưa có quyền thêm chương trình tour.'
        : ''

  return (
    <div className="space-y-6">
      {programs.length === 0 && (
        <p className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          AI không thấy chương trình tour nào trong file{job.programExtraction?.fileNote ? `: ${job.programExtraction.fileNote}` : '.'}
        </p>
      )}
      {programs.map((program, index) => {
        const item = itemOf(index)
        const flags = flagsForProgram(checks.flags, index)
        const gate = programGate(checks.flags, index, job.options.acknowledged)
        const readOnly = !rights.editable || locked(index)
        const errors: FieldErrors = new Map(flags.filter((f) => f.path && mustFix(f)).map((f) => [f.path!, f.message]))
        return (
          <section key={index} className="space-y-5">
            <h2 className="font-display text-xl font-bold text-foreground">
              {programs.length > 1 && `Chương trình ${index + 1}: `}{program.content.title || 'Chưa có tên'}
            </h2>
            {item && <Outcome item={item} />}
            {item?.status !== 'imported' && <Flags flags={flags} acked={acked} editable={!readOnly} onToggle={toggle} />}
            <ProgramFields
              review
              idPrefix={`ct${index + 1}-`}
              value={program.content}
              onChange={(field, next) => edit(index, { content: { ...program.content, [field]: next } as ProgramContent })}
              errors={errors}
              readOnly={readOnly}
              clientName={program.clientName}
              onClientName={(clientName) => edit(index, { clientName })}
            />
            {rights.editable && !['imported', 'rejected'].includes(item?.status ?? '') && (
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-4">
                <MVButton type="button" size="sm" loading={pending} disabled={dirty || !gate.ok || Boolean(blocked)} onClick={() => run(() => importProgramAction(job.id, index))}>
                  <CheckCircle2 /> Nhập thành bản nháp
                </MVButton>
                <p className="min-w-0 flex-1 text-sm text-muted-foreground">
                  {blocked || (dirty ? 'Bấm "Lưu & tính lại" để máy kiểm tra phần vừa sửa.' : gate.ok ? 'Tạo chương trình nháp trong Tour đoàn thiết kế riêng, khách chưa thấy.' : gate.reason)}
                </p>
                <Reject pending={pending} onReject={(note) => run(() => rejectProgramAction(job.id, index, note))} />
              </div>
            )}
          </section>
        )
      })}

      {rights.editable && (
        <>
          {(programs.length === 0 || (rights.canRetry && items.length === 0)) && (
            <div className="flex flex-wrap items-center gap-3">
              {rights.canRetry && items.length === 0 && (
                <MVButton type="button" variant="outline" size="sm" loading={pending} onClick={onRerun}>
                  <RotateCcw /> Cho AI đọc lại từ đầu
                </MVButton>
              )}
              {programs.length === 0 && <Reject pending={pending} onReject={(note) => run(() => rejectProgramAction(job.id, null, note))} />}
            </div>
          )}
          {programs.length > 0 && (
            <div className="sticky bottom-0 z-10 space-y-3 rounded-t-xl border border-border bg-background/95 p-4 backdrop-blur">
              {children}
              <div className="flex flex-wrap items-end gap-3">
                <label className="min-w-56 flex-1 space-y-1 text-sm">
                  <span className="font-medium">Tên khách, đối tác cần ẩn (cách nhau bằng dấu phẩy)</span>
                  <input className={FIELD} value={hiddenNames} onChange={(e) => { setHiddenNames(e.target.value); setDirty(true) }} />
                </label>
                <MVButton type="button" variant={dirty ? 'primary' : 'outline'} size="sm" loading={pending} disabled={!dirty} onClick={save}>
                  <ShieldCheck /> Lưu &amp; tính lại
                </MVButton>
              </div>
            </div>
          )}
        </>
      )}
      {(!rights.editable || programs.length === 0) && children}
    </div>
  )
}
