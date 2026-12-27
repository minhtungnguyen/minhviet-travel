'use client'

import { useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { AlertCircle, ArrowRight, CheckCircle2, ChevronDown, ExternalLink, Lock, RotateCcw } from 'lucide-react'
import { MVButton } from '@/components/mv/mv-button'
import { SchemaField, humanize, type FieldErrors } from '@/components/admin/content-editor/schema-form'
import { CMS_PAGES, type CmsPageDefinition, type CmsPageKey } from '@/lib/cms/page-registry'
import { stableStringify } from '@/lib/cms/page-draft'
import { publishPageAction, savePageDraftAction } from '@/app/admin/noi-dung/actions'
import { cn } from '@/lib/utils'

export function PageContentEditor({
  pageKey,
  initialContent,
  editedKeys,
  statusLabel,
  hasUnpublishedDraft,
  canUpdate,
  canPublish,
  notice,
}: {
  pageKey: CmsPageKey
  initialContent: Record<string, unknown>
  editedKeys: string[]
  statusLabel: string
  hasUnpublishedDraft: boolean
  canUpdate: boolean
  canPublish: boolean
  notice?: string
}) {
  const def = CMS_PAGES[pageKey] as unknown as CmsPageDefinition
  const seed = useMemo(() => def.schema.parse(def.seed) as Record<string, unknown>, [def])
  const [content, setContent] = useState(initialContent)
  const [saved, setSaved] = useState(initialContent)
  const [open, setOpen] = useState<string | null>(Object.keys(def.schema.shape)[0] ?? null)
  const [errors, setErrors] = useState<FieldErrors>(new Map())
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [isPending, startTransition] = useTransition()
  const readOnly = new Set(def.readOnlyKeys ?? [])
  const dirty = stableStringify(content) !== stableStringify(saved)

  const save = () =>
    startTransition(async () => {
      setMessage(null)
      const result = await savePageDraftAction(pageKey, content)
      if (!result.ok) {
        setErrors(new Map((result.errors ?? []).map((e) => [e.path, e.message])))
        const first = result.errors?.[0]?.path.split('.')[0]
        if (first) setOpen(first)
        setMessage({ ok: false, text: result.message })
        return
      }
      setErrors(new Map())
      setSaved(content)
      setMessage({ ok: true, text: result.message })
    })

  const publish = () =>
    startTransition(async () => {
      setMessage(null)
      if (dirty) {
        const saveResult = await savePageDraftAction(pageKey, content)
        if (!saveResult.ok) {
          setErrors(new Map((saveResult.errors ?? []).map((e) => [e.path, e.message])))
          setMessage({ ok: false, text: saveResult.message })
          return
        }
        setSaved(content)
      }
      const result = await publishPageAction(pageKey)
      setMessage({ ok: result.ok, text: result.message })
    })

  const keys = Object.keys(def.schema.shape)
  const shape = def.schema.shape as Record<string, import('zod').ZodType>

  return (
    <div className="max-w-4xl space-y-5 pb-24">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/admin/noi-dung" className="text-xs text-muted-foreground hover:underline">
            ← Nội dung trang
          </Link>
          <h1 className="mt-1 font-display text-2xl font-bold text-foreground">{def.label}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {statusLabel}
            {hasUnpublishedDraft && ' · có bản nháp chưa xuất bản'}
          </p>
        </div>
        <a href={def.path} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm text-mv-journey-blue hover:underline">
          Xem trang <ExternalLink className="size-4" />
        </a>
      </div>

      {notice && (
        <p className="flex items-start gap-2 rounded-lg bg-amber-50 px-3.5 py-3 text-sm text-amber-900">
          <AlertCircle className="mt-0.5 size-4 shrink-0" /> {notice}
        </p>
      )}

      <p className="text-sm text-muted-foreground">
        Sửa chữ và ảnh rồi bấm <strong>Lưu nháp</strong>. Khách chỉ thấy thay đổi sau khi bấm <strong>Xuất bản</strong>. Phần nào không sửa sẽ giữ nội dung gốc.
      </p>

      <div className="space-y-3">
        {keys.map((key) => {
          const managed = def.managedKeys?.[key]
          if (managed) {
            return (
              <Link key={key} href={managed.href} className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 hover:bg-secondary/40">
                <span className="font-display text-base font-semibold text-foreground">{managed.label}</span>
                <span className="text-sm text-muted-foreground">Sửa ở mục riêng</span>
                <ArrowRight className="ml-auto size-5 text-muted-foreground" />
              </Link>
            )
          }
          const isOpen = open === key
          const locked = readOnly.has(key)
          const changed = stableStringify(content[key]) !== stableStringify(seed[key])
          const hasError = [...errors.keys()].some((p) => p === key || p.startsWith(`${key}.`))
          return (
            <section key={key} className={cn('rounded-xl border bg-card', hasError ? 'border-destructive' : 'border-border')}>
              <button type="button" onClick={() => setOpen(isOpen ? null : key)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
                <span className="font-display text-base font-semibold text-foreground">{def.sectionLabels?.[key] ?? humanize(key)}</span>
                {locked && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[11px] text-muted-foreground">
                    <Lock className="size-3" /> Chỉ xem
                  </span>
                )}
                {(changed || editedKeys.includes(key)) && !locked && (
                  <span className="rounded-full bg-mv-journey-blue/10 px-2 py-0.5 text-[11px] font-semibold text-mv-journey-blue">Đã sửa</span>
                )}
                <ChevronDown className={cn('ml-auto size-5 text-muted-foreground transition-transform', isOpen && 'rotate-180')} />
              </button>
              {isOpen && (
                <div className="space-y-3 border-t border-border px-4 py-4">
                  {locked && <p className="text-xs text-muted-foreground">Dữ liệu này lấy từ bảng giá/quyền lợi chính thức nên không sửa ở đây.</p>}
                  <SchemaField
                    schema={shape[key]}
                    value={content[key]}
                    onChange={(v) => setContent((c) => ({ ...c, [key]: v }))}
                    path={[key]}
                    label={def.sectionLabels?.[key] ?? humanize(key)}
                    errors={errors}
                    readOnly={locked || !canUpdate}
                  />
                  {changed && !locked && canUpdate && (
                    <button type="button" onClick={() => setContent((c) => ({ ...c, [key]: structuredClone(seed[key]) }))} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
                      <RotateCcw className="size-3.5" /> Trả phần này về nội dung gốc
                    </button>
                  )}
                </div>
              )}
            </section>
          )
        })}
      </div>

      {canUpdate && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 backdrop-blur">
          <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-3 px-4 py-3">
            {message && (
              <p className={cn('flex items-center gap-1.5 text-sm', message.ok ? 'text-emerald-700' : 'text-destructive')}>
                {message.ok ? <CheckCircle2 className="size-4" /> : <AlertCircle className="size-4" />} {message.text}
              </p>
            )}
            {!message && dirty && <p className="text-sm text-muted-foreground">Có thay đổi chưa lưu.</p>}
            <div className="ml-auto flex gap-2">
              <MVButton type="button" variant="outline" size="sm" loading={isPending} disabled={!dirty} onClick={save}>
                Lưu nháp
              </MVButton>
              <MVButton type="button" size="sm" loading={isPending} onClick={publish}>
                {canPublish ? 'Xuất bản' : 'Gửi duyệt'}
              </MVButton>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
