'use client'

import { useId, useMemo, useState } from 'react'
import { Check, Search, X } from 'lucide-react'
import { foldVietnamese } from '@/modules/content/domain/article-content'
import type { ServiceTopic } from '@/modules/content/domain/service-topics'
import { cn } from '@/lib/utils'

/**
 * "Chủ đề dịch vụ liên quan": pick 0..n topics. Each topic is a real
 * checkbox (keyboard: Tab + Space, works the same on phones); the selected
 * state shows a tick and bold text, not only a colour. A search box appears
 * once the list is long. A hidden topic stays visible only while it is
 * still linked, so the editor can remove it.
 */
export function ServiceTopicPicker({
  topics,
  value,
  onChange,
  disabled,
}: {
  topics: ServiceTopic[]
  value: string[]
  onChange: (next: string[]) => void
  disabled?: boolean
}) {
  const id = useId()
  const [q, setQ] = useState('')
  const selected = new Set(value)
  const visible = useMemo(() => {
    const needle = foldVietnamese(q.trim())
    return topics.filter((t) => (t.status === 'ACTIVE' || selected.has(t.id)) && (!needle || foldVietnamese(`${t.name} ${t.key}`).includes(needle)))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- selected derives from value
  }, [topics, q, value])
  const toggle = (topicId: string) => onChange(selected.has(topicId) ? value.filter((v) => v !== topicId) : [...value, topicId])
  const names = new Map(topics.map((t) => [t.id, t]))

  return (
    <fieldset className="space-y-2.5" aria-describedby={`${id}-hint`} disabled={disabled}>
      <legend className="text-sm font-medium text-foreground">Chủ đề dịch vụ liên quan</legend>
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        Không bắt buộc, chọn được nhiều. Dùng để đưa bài vào khối “bài viết hữu ích” trên trang dịch vụ (ví dụ trang Vé máy bay). Khác với Chuyên mục chính ở trên: chuyên mục chỉ xếp bài trong trang Tin tức.
      </p>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Chủ đề đã chọn">
          {value.map((topicId) => (
            <li key={topicId} className="inline-flex items-center gap-1 rounded-full border border-sky-300 bg-sky-50 py-0.5 pl-2.5 pr-1 text-xs font-semibold text-sky-900">
              {names.get(topicId)?.name ?? 'Chủ đề không còn'}
              {names.get(topicId)?.status === 'INACTIVE' && <span className="font-normal">(đang ẩn)</span>}
              {!disabled && (
                <button type="button" onClick={() => toggle(topicId)} className="grid size-5 place-items-center rounded-full hover:bg-sky-100" aria-label={`Bỏ chủ đề ${names.get(topicId)?.name ?? ''}`}>
                  <X className="size-3" aria-hidden />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {topics.length > 6 && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" aria-hidden />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tìm chủ đề"
            aria-label="Tìm chủ đề dịch vụ"
            className="h-9 w-full rounded-lg border border-border bg-background pl-8 pr-2 text-sm outline-none focus:border-primary"
          />
        </div>
      )}
      <div className="flex flex-wrap gap-1.5">
        {visible.map((t) => {
          const on = selected.has(t.id)
          return (
            <label
              key={t.id}
              className={cn(
                'inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary',
                on ? 'border-sky-500 bg-sky-50 font-semibold text-sky-900' : 'border-border bg-background text-foreground hover:bg-secondary',
                disabled && 'cursor-not-allowed opacity-60',
              )}
              title={t.description ?? undefined}
            >
              <input type="checkbox" className="sr-only" checked={on} onChange={() => toggle(t.id)} />
              {on ? <Check className="size-3.5" aria-hidden /> : <span className="size-3.5 rounded-full border border-muted-foreground/40" aria-hidden />}
              {t.name}
            </label>
          )
        })}
        {visible.length === 0 && <span className="text-xs text-muted-foreground">Không có chủ đề khớp “{q}”.</span>}
      </div>
    </fieldset>
  )
}
