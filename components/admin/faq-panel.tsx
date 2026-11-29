'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, ArrowDown, ArrowUp, ExternalLink, Pencil, Plus } from 'lucide-react'
import { MVButton } from '@/components/mv/mv-button'
import {
  createFaqAction,
  createFaqGroupAction,
  importDefaultFaqsAction,
  moveFaqItemAction,
  updateFaqAction,
  updateFaqGroupAction,
  type ActionResult,
} from '@/app/admin/cms/faqs/actions'

type Status = 'ACTIVE' | 'INACTIVE' | 'ARCHIVED'
export type AdminFaqItem = { id: string; question: string; answer: string; status: Status }
export type AdminFaqGroup = { id: string; title: string; status: Status; items: AdminFaqItem[] }

const inputClass =
  'w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm outline-none focus:border-primary'
const linkButton = 'text-xs font-semibold text-primary hover:underline disabled:opacity-50'

function StatusBadge({ status }: { status: Status }) {
  return (
    <span
      className={
        status === 'ACTIVE'
          ? 'rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary'
          : 'rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground'
      }
    >
      {status === 'ACTIVE' ? 'Đang hiện' : 'Đang ẩn'}
    </span>
  )
}

export function FaqPanel({
  pageKey,
  pageLabel,
  pagePath,
  groups,
  canWrite,
}: {
  pageKey: string
  pageLabel: string
  pagePath: string
  groups: AdminFaqGroup[]
  canWrite: boolean
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState({ question: '', answer: '' })
  const [newGroupTitle, setNewGroupTitle] = useState('')
  const [addingTo, setAddingTo] = useState<string | null>(null)

  function act(fn: () => Promise<ActionResult>, onDone?: () => void) {
    setError(null)
    startTransition(async () => {
      const result = await fn()
      if (!result.ok) {
        setError(result.message)
        return
      }
      onDone?.()
      router.refresh()
    })
  }

  function startEdit(key: string, question = '', answer = '') {
    setEditing(key)
    setDraft({ question, answer })
  }

  const total = groups.reduce((sum, g) => sum + g.items.length, 0)

  return (
    <div className="space-y-6">
      {error && (
        <p className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3.5 py-3 text-sm leading-relaxed text-destructive">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
        <p className="text-sm text-muted-foreground">
          Trang <strong className="text-foreground">{pageLabel}</strong>: {groups.length} nhóm, {total} câu hỏi trong CMS.
        </p>
        <a href={pagePath} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
          Xem trang <ExternalLink className="size-4" />
        </a>
      </div>

      {groups.length === 0 && (
        <div className="space-y-3 rounded-xl border border-dashed border-border bg-card p-6">
          <h2 className="font-display text-base font-semibold text-foreground">Chưa có Hỏi đáp trong CMS</h2>
          <p className="text-sm text-muted-foreground">
            Website đang hiển thị nội dung mặc định có sẵn trong mã. Bấm nút dưới để chép toàn bộ nội dung đó vào CMS, sau đó có thể
            sửa từng câu tại đây.
          </p>
          {canWrite && (
            <MVButton size="sm" loading={isPending} onClick={() => act(() => importDefaultFaqsAction(pageKey))}>
              Nạp nội dung hiện có vào CMS
            </MVButton>
          )}
        </div>
      )}

      {groups.map((group, groupIndex) => (
        <section key={group.id} className="space-y-3 rounded-xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {editing === `group:${group.id}` ? (
              <form
                className="flex flex-1 gap-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  act(() => updateFaqGroupAction(group.id, { title: draft.question }), () => setEditing(null))
                }}
              >
                <input
                  className={inputClass}
                  value={draft.question}
                  onChange={(e) => setDraft({ ...draft, question: e.target.value })}
                  aria-label="Tên nhóm"
                />
                <MVButton type="submit" size="sm" loading={isPending}>
                  Lưu
                </MVButton>
                <button type="button" className={linkButton} onClick={() => setEditing(null)}>
                  Huỷ
                </button>
              </form>
            ) : (
              <h2 className="font-display text-lg font-semibold text-foreground">{group.title}</h2>
            )}
            <div className="flex items-center gap-3">
              <StatusBadge status={group.status} />
              {canWrite && editing !== `group:${group.id}` && (
                <>
                  <button
                    type="button"
                    className={linkButton}
                    disabled={isPending || groupIndex === 0}
                    onClick={() => act(() => moveFaqItemAction('group', group.id, 'up', pageKey))}
                    aria-label="Đưa nhóm lên"
                  >
                    <ArrowUp className="size-4" />
                  </button>
                  <button
                    type="button"
                    className={linkButton}
                    disabled={isPending || groupIndex === groups.length - 1}
                    onClick={() => act(() => moveFaqItemAction('group', group.id, 'down', pageKey))}
                    aria-label="Đưa nhóm xuống"
                  >
                    <ArrowDown className="size-4" />
                  </button>
                  <button type="button" className={linkButton} onClick={() => startEdit(`group:${group.id}`, group.title)}>
                    Đổi tên
                  </button>
                  <button
                    type="button"
                    className={linkButton}
                    disabled={isPending}
                    onClick={() =>
                      act(() => updateFaqGroupAction(group.id, { status: group.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' }))
                    }
                  >
                    {group.status === 'ACTIVE' ? 'Ẩn nhóm' : 'Hiện nhóm'}
                  </button>
                </>
              )}
            </div>
          </div>

          <ol className="divide-y divide-border rounded-lg border border-border">
            {group.items.map((item, itemIndex) => (
              <li key={item.id} className="p-4">
                {editing === item.id ? (
                  <form
                    className="space-y-2"
                    onSubmit={(e) => {
                      e.preventDefault()
                      act(() => updateFaqAction(item.id, draft), () => setEditing(null))
                    }}
                  >
                    <input
                      className={inputClass}
                      value={draft.question}
                      onChange={(e) => setDraft({ ...draft, question: e.target.value })}
                      aria-label="Câu hỏi"
                    />
                    <textarea
                      className={inputClass}
                      rows={5}
                      value={draft.answer}
                      onChange={(e) => setDraft({ ...draft, answer: e.target.value })}
                      aria-label="Câu trả lời"
                    />
                    <div className="flex items-center gap-3">
                      <MVButton type="submit" size="sm" loading={isPending}>
                        Lưu
                      </MVButton>
                      <button type="button" className={linkButton} onClick={() => setEditing(null)}>
                        Huỷ
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="flex items-start justify-between gap-4">
                    <div className={item.status === 'ACTIVE' ? '' : 'opacity-60'}>
                      <p className="text-sm font-semibold text-foreground">{item.question}</p>
                      <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{item.answer}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-2">
                      <StatusBadge status={item.status} />
                      {canWrite && (
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            className={linkButton}
                            disabled={isPending || itemIndex === 0}
                            onClick={() => act(() => moveFaqItemAction('faq', item.id, 'up', pageKey))}
                            aria-label="Đưa câu hỏi lên"
                          >
                            <ArrowUp className="size-4" />
                          </button>
                          <button
                            type="button"
                            className={linkButton}
                            disabled={isPending || itemIndex === group.items.length - 1}
                            onClick={() => act(() => moveFaqItemAction('faq', item.id, 'down', pageKey))}
                            aria-label="Đưa câu hỏi xuống"
                          >
                            <ArrowDown className="size-4" />
                          </button>
                          <button
                            type="button"
                            className={linkButton}
                            onClick={() => startEdit(item.id, item.question, item.answer)}
                            aria-label="Sửa"
                          >
                            <Pencil className="size-4" />
                          </button>
                          <button
                            type="button"
                            className={linkButton}
                            disabled={isPending}
                            onClick={() =>
                              act(() => updateFaqAction(item.id, { status: item.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' }))
                            }
                          >
                            {item.status === 'ACTIVE' ? 'Ẩn' : 'Hiện'}
                          </button>
                          <button
                            type="button"
                            className="text-xs font-semibold text-destructive hover:underline disabled:opacity-50"
                            disabled={isPending}
                            onClick={() => act(() => updateFaqAction(item.id, { status: 'ARCHIVED' }))}
                          >
                            Xoá
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </li>
            ))}
            {group.items.length === 0 && <li className="p-4 text-sm text-muted-foreground">Nhóm chưa có câu hỏi.</li>}
          </ol>

          {canWrite &&
            (addingTo === group.id ? (
              <form
                className="space-y-2 rounded-lg bg-secondary/50 p-4"
                onSubmit={(e) => {
                  e.preventDefault()
                  act(() => createFaqAction(group.id, draft.question, draft.answer), () => {
                    setAddingTo(null)
                    setDraft({ question: '', answer: '' })
                  })
                }}
              >
                <input
                  required
                  className={inputClass}
                  placeholder="Câu hỏi, ví dụ: Bay Tết nên đặt vé trước bao lâu?"
                  value={draft.question}
                  onChange={(e) => setDraft({ ...draft, question: e.target.value })}
                />
                <textarea
                  required
                  className={inputClass}
                  rows={4}
                  placeholder="Câu trả lời"
                  value={draft.answer}
                  onChange={(e) => setDraft({ ...draft, answer: e.target.value })}
                />
                <div className="flex items-center gap-3">
                  <MVButton type="submit" size="sm" loading={isPending}>
                    Thêm câu hỏi
                  </MVButton>
                  <button type="button" className={linkButton} onClick={() => setAddingTo(null)}>
                    Huỷ
                  </button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary"
                onClick={() => {
                  setEditing(null)
                  setDraft({ question: '', answer: '' })
                  setAddingTo(group.id)
                }}
              >
                <Plus className="size-4" /> Thêm câu hỏi vào nhóm này
              </button>
            ))}
        </section>
      ))}

      {canWrite && groups.length > 0 && (
        <form
          className="flex flex-wrap gap-2 rounded-xl border border-border bg-card p-5"
          onSubmit={(e) => {
            e.preventDefault()
            act(() => createFaqGroupAction(pageKey, newGroupTitle), () => setNewGroupTitle(''))
          }}
        >
          <input
            required
            className={`${inputClass} flex-1`}
            placeholder="Tên nhóm mới, ví dụ: Bay dịp Tết"
            value={newGroupTitle}
            onChange={(e) => setNewGroupTitle(e.target.value)}
          />
          <MVButton type="submit" size="sm" loading={isPending}>
            Thêm nhóm
          </MVButton>
        </form>
      )}
    </div>
  )
}
