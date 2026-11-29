'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, Plus } from 'lucide-react'
import { MVButton } from '@/components/mv/mv-button'
import { createNewsCategoryAction, updateNewsCategoryAction } from '@/app/admin/tin-tuc/actions'
import { slugify } from '@/modules/content/domain/article-content'
import type { NewsCategory } from '@/app/admin/tin-tuc/load'
import { cn } from '@/lib/utils'

const INPUT = 'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary disabled:opacity-60'

type Draft = { name: string; slug: string; description: string; position: string; status: NewsCategory['status'] }

function toDraft(c?: NewsCategory): Draft {
  return { name: c?.name ?? '', slug: c?.slug ?? '', description: c?.description ?? '', position: String(c?.position ?? 0), status: c?.status ?? 'ACTIVE' }
}

function CategoryRow({ category, canWrite }: { category: NewsCategory; canWrite: boolean }) {
  const router = useRouter()
  const [d, setD] = useState(toDraft(category))
  const [pending, start] = useTransition()
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const dirty = JSON.stringify(d) !== JSON.stringify(toDraft(category))

  function save() {
    setMsg(null)
    start(async () => {
      const r = await updateNewsCategoryAction(category.id, {
        name: d.name.trim(),
        slug: d.slug.trim(),
        description: d.description.trim() || undefined,
        position: Number(d.position) || 0,
        status: d.status,
      })
      setMsg(r.ok ? { ok: true, text: 'Đã lưu.' } : { ok: false, text: r.message })
      if (r.ok) router.refresh()
    })
  }

  return (
    <tr className="align-top">
      <td className="px-3 py-3">
        <input className={INPUT} value={d.name} disabled={!canWrite} onChange={(e) => setD({ ...d, name: e.target.value })} />
        <input className={cn(INPUT, 'mt-2 font-mono text-xs')} value={d.slug} disabled={!canWrite} onChange={(e) => setD({ ...d, slug: e.target.value })} />
      </td>
      <td className="px-3 py-3">
        <textarea className={cn(INPUT, 'h-[88px] py-2')} value={d.description} disabled={!canWrite} maxLength={500} onChange={(e) => setD({ ...d, description: e.target.value })} />
      </td>
      <td className="px-3 py-3">
        <input type="number" className={cn(INPUT, 'w-20')} value={d.position} disabled={!canWrite} onChange={(e) => setD({ ...d, position: e.target.value })} />
      </td>
      <td className="px-3 py-3">
        <select className={INPUT} value={d.status} disabled={!canWrite} onChange={(e) => setD({ ...d, status: e.target.value as Draft['status'] })}>
          <option value="ACTIVE">Hiện</option>
          <option value="INACTIVE">Ẩn</option>
        </select>
      </td>
      <td className="px-3 py-3 text-center text-muted-foreground">{category.articleCount}</td>
      <td className="px-3 py-3">
        {canWrite && (
          <MVButton type="button" size="sm" variant={dirty ? 'primary' : 'outline'} disabled={!dirty} loading={pending} onClick={save}>
            Lưu
          </MVButton>
        )}
        {msg && <p className={cn('mt-1 text-xs', msg.ok ? 'text-emerald-700' : 'text-red-600')}>{msg.text}</p>}
      </td>
    </tr>
  )
}

/** Admin → Tin tức → Chuyên mục: rename, reorder, hide, and add categories. */
export function NewsCategoryManager({ websiteId, categories, canWrite }: { websiteId: string; categories: NewsCategory[]; canWrite: boolean }) {
  const router = useRouter()
  const [d, setD] = useState<Draft>(toDraft())
  const [slugTouched, setSlugTouched] = useState(false)
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function create(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    start(async () => {
      const r = await createNewsCategoryAction({
        websiteId,
        locale: 'vi',
        name: d.name.trim(),
        slug: (d.slug || slugify(d.name)).trim(),
        description: d.description.trim() || undefined,
        position: Number(d.position) || Math.max(0, ...categories.map((c) => c.position)) + 1,
      })
      if (!r.ok) return setError(r.message)
      setD(toDraft())
      setSlugTouched(false)
      router.refresh()
    })
  }

  return (
    <div className="space-y-6">
      <section className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-3 py-2.5">Tên và đường dẫn</th>
              <th className="px-3 py-2.5">Mô tả (hiện ở đầu trang chuyên mục)</th>
              <th className="px-3 py-2.5">Thứ tự</th>
              <th className="px-3 py-2.5">Hiển thị</th>
              <th className="px-3 py-2.5 text-center">Số bài</th>
              <th className="px-3 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {categories.map((c) => (
              <CategoryRow key={`${c.id}-${c.name}-${c.slug}-${c.position}-${c.status}-${c.description}`} category={c} canWrite={canWrite} />
            ))}
          </tbody>
        </table>
      </section>
      <p className="text-xs text-muted-foreground">
        Đổi đường dẫn của chuyên mục đang có bài sẽ đổi địa chỉ trang chuyên mục trên website. Chuyên mục “Ẩn” không hiện trên website, bài trong đó vẫn giữ nguyên.
      </p>

      {canWrite && (
        <form onSubmit={create} className="rounded-xl border border-border bg-card p-5">
          <h2 className="font-display text-base font-semibold">Thêm chuyên mục</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_100px]">
            <input
              className={INPUT}
              required
              maxLength={120}
              placeholder="Tên chuyên mục, VD: Du lịch Nhật Bản"
              value={d.name}
              onChange={(e) => setD({ ...d, name: e.target.value, slug: slugTouched ? d.slug : slugify(e.target.value) })}
            />
            <input
              className={cn(INPUT, 'font-mono text-xs')}
              placeholder="du-lich-nhat-ban"
              value={d.slug}
              onChange={(e) => {
                setSlugTouched(true)
                setD({ ...d, slug: e.target.value })
              }}
            />
            <input type="number" className={INPUT} placeholder="Thứ tự" value={d.position === '0' ? '' : d.position} onChange={(e) => setD({ ...d, position: e.target.value })} />
          </div>
          <textarea className={cn(INPUT, 'mt-3 h-20 py-2')} maxLength={500} placeholder="Mô tả ngắn" value={d.description} onChange={(e) => setD({ ...d, description: e.target.value })} />
          {error && (
            <p className="mt-3 flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              <AlertCircle className="mt-0.5 size-4 shrink-0" /> {error}
            </p>
          )}
          <MVButton type="submit" size="sm" className="mt-3" loading={pending}>
            <Plus /> Thêm chuyên mục
          </MVButton>
        </form>
      )}
    </div>
  )
}
