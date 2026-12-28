'use client'

import { useEffect, useState } from 'react'
import { AlertCircle, Newspaper, Pencil, Radio, Trash2, Video } from 'lucide-react'
import { ArticleBody } from '@/components/content/article-body'
import { linkEntries, removeKeptBlock, updateKeptBlock, type BodyEdit, type LinkBlock, type LinkEntry } from '@/lib/content/article-form-codec'
import { audioLinkHint, EMPTY_LINK_FORM, formToLinkBlock, linkBlockToForm, type LinkBlockForm, type LinkBlockType } from '@/lib/content/link-block-form'
import type { PressKind } from '@/modules/content/schemas/content.schema'
import { cn } from '@/lib/utils'

const INPUT = 'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary'

const TABS: { type: LinkBlockType; label: string; Icon: typeof Video }[] = [
  { type: 'video', label: 'Video YouTube', Icon: Video },
  { type: 'audio', label: 'Nghe FM', Icon: Radio },
  { type: 'press', label: 'Báo chí', Icon: Newspaper },
]
const PRESS_KIND_LABELS: Record<PressKind, string> = { article: 'Bài báo', video: 'Video', audio: 'Phát thanh' }

/** Paste a link, fill in a name: adds or edits one video, FM or press block. */
export function LinkBlockDialog({ initial, onSave, onClose }: { initial?: LinkBlock; onSave: (block: LinkBlock) => void; onClose: () => void }) {
  const [form, setForm] = useState<LinkBlockForm>(() => (initial ? linkBlockToForm(initial) : EMPTY_LINK_FORM))
  const [error, setError] = useState<string | null>(null)
  const set = (patch: Partial<LinkBlockForm>) => {
    setError(null)
    setForm((prev) => ({ ...prev, ...patch }))
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  function save() {
    const result = formToLinkBlock(form)
    if ('error' in result) setError(result.error)
    else onSave(result.block)
  }

  const { type } = form
  return (
    // Not a <form>: the dialog sits inside the article form.
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Chèn video, FM, báo chí">
      <div
        className="w-full max-w-lg space-y-4 rounded-xl bg-card p-5 shadow-xl"
        onKeyDown={(e) => {
          if (e.key === 'Enter' && e.target instanceof HTMLInputElement) {
            e.preventDefault()
            save()
          }
        }}
      >
        <h2 className="font-display text-base font-semibold">{initial ? 'Sửa khối' : 'Chèn video, FM, báo chí'}</h2>
        <div className="grid grid-cols-3 gap-2">
          {TABS.map(({ type: t, label, Icon }) => (
            <button
              key={t}
              type="button"
              aria-pressed={type === t}
              onClick={() => set({ type: t })}
              className={cn(
                'flex flex-col items-center gap-1 rounded-lg border px-2 py-2.5 text-xs',
                type === t ? 'border-primary bg-primary/10 font-semibold text-primary ring-1 ring-primary' : 'border-border hover:bg-secondary',
              )}
            >
              <Icon className="size-5" /> {label}
            </button>
          ))}
        </div>
        <Row
          label="Link *"
          hint={
            type === 'video'
              ? 'Trên YouTube bấm Chia sẻ, Sao chép đường liên kết, rồi dán vào đây.'
              : type === 'audio'
                ? audioLinkHint(form.url)
                : 'Địa chỉ bài trên trang của báo hoặc đài.'
          }
        >
          <input className={INPUT} autoFocus inputMode="url" maxLength={1000} value={form.url} onChange={(e) => set({ url: e.target.value })} placeholder={type === 'video' ? 'https://youtu.be/…' : 'https://…'} />
        </Row>
        <Row label={type === 'video' ? 'Tên video' : type === 'audio' ? 'Tên chương trình *' : 'Tiêu đề bài *'}>
          <input className={INPUT} maxLength={type === 'press' ? 300 : 200} value={form.title} onChange={(e) => set({ title: e.target.value })} />
        </Row>
        {type !== 'video' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Row label={type === 'audio' ? 'Tên đài' : 'Tên báo / đài *'}>
              <input className={INPUT} maxLength={120} value={form.outlet} onChange={(e) => set({ outlet: e.target.value })} />
            </Row>
            <Row label={type === 'audio' ? 'Ngày phát sóng' : 'Ngày đăng'}>
              <input className={INPUT} type="date" value={form.date} onChange={(e) => set({ date: e.target.value })} />
            </Row>
          </div>
        )}
        {type === 'press' && (
          <>
            <Row label="Loại">
              <select className={INPUT} value={form.kind} onChange={(e) => set({ kind: e.target.value as PressKind })}>
                {(Object.keys(PRESS_KIND_LABELS) as PressKind[]).map((kind) => (
                  <option key={kind} value={kind}>
                    {PRESS_KIND_LABELS[kind]}
                  </option>
                ))}
              </select>
            </Row>
            <Row label="Tóm tắt" hint="1 đến 2 câu bằng lời của mình, không chép nguyên bài báo.">
              <textarea className={cn(INPUT, 'h-auto py-2')} rows={3} maxLength={400} value={form.excerpt} onChange={(e) => set({ excerpt: e.target.value })} />
            </Row>
          </>
        )}
        {error && (
          <p role="alert" className="flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle className="mt-0.5 size-4 shrink-0" /> {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-border px-3 py-2 text-sm text-muted-foreground hover:bg-secondary">
            Huỷ
          </button>
          <button type="button" onClick={save} className="rounded-lg bg-mv-journey-blue px-4 py-2 text-sm font-semibold text-white hover:opacity-90">
            {initial ? 'Cập nhật' : 'Chèn vào bài'}
          </button>
        </div>
      </div>
    </div>
  )
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
    </label>
  )
}

/** Every video, FM and press block of the body, with edit, delete and a live preview. */
export function LinkBlocksPanel({ edit, readOnly, onChange }: { edit: BodyEdit; readOnly: boolean; onChange: (edit: BodyEdit) => void }) {
  const [editing, setEditing] = useState<LinkEntry | null>(null)
  const entries = linkEntries(edit.text, edit.kept)
  if (!entries.length) return null
  return (
    <div className="space-y-3 rounded-lg border border-border bg-muted/20 p-3">
      <p className="flex items-center gap-1.5 text-sm font-medium">
        <Radio className="size-4" /> Video, FM, báo chí trong bài
      </p>
      {entries.map((entry) => (
        <div key={entry.keptIndex} className="space-y-2 rounded-lg border border-border bg-card p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Xem trước trên website</p>
            {!readOnly && (
              <div className="flex gap-1 text-xs">
                <button type="button" onClick={() => setEditing(entry)} className="inline-flex items-center gap-1 rounded-md px-2 py-1 hover:bg-secondary">
                  <Pencil className="size-3.5" /> Sửa
                </button>
                <button type="button" onClick={() => onChange(removeKeptBlock(edit, entry.keptIndex))} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-red-700 hover:bg-red-50">
                  <Trash2 className="size-3.5" /> Bỏ
                </button>
              </div>
            )}
          </div>
          <div className="mx-auto max-w-md">
            <ArticleBody blocks={[entry.block]} toc={[]} mediaUrls={{}} />
          </div>
        </div>
      ))}
      {editing && (
        <LinkBlockDialog
          initial={editing.block}
          onClose={() => setEditing(null)}
          onSave={(block) => {
            onChange(updateKeptBlock(edit, editing.keptIndex, block))
            setEditing(null)
          }}
        />
      )}
    </div>
  )
}
