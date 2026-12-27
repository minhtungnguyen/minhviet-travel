'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Plus } from 'lucide-react'
import { saveSupplierGroupAction } from '@/app/admin/nha-cung-cap/actions'
import { SUPPLIER_TIERS, SUPPLIER_TIER_LABELS, categoryTone, type SupplierCategory, type SupplierTier } from '@/lib/suppliers/groups'
import { cn } from '@/lib/utils'

const INPUT = 'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary'
type Draft = { id: string | null; name: string; tier: SupplierTier; sortOrder: string; active: boolean }

/** Two-tier list of supplier groups: add, rename, reorder, hide. */
export function SupplierGroupManager({ websiteId, categories, usage }: { websiteId: string; categories: SupplierCategory[]; usage: Record<string, number> }) {
  const router = useRouter()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const open = (next: Draft | null) => {
    setDraft(next)
    setError(null)
  }
  const nextOrder = (tier: SupplierTier) => String(Math.max(0, ...categories.filter((c) => c.tier === tier && c.key !== 'OTHER').map((c) => c.sortOrder)) + 5)

  function save(e: React.FormEvent) {
    e.preventDefault()
    if (!draft) return
    startTransition(async () => {
      const result = await saveSupplierGroupAction(websiteId, draft.id, draft)
      if (!result.ok) return setError(result.message)
      open(null)
      router.refresh()
    })
  }

  const form = draft && (
    <form onSubmit={save} className="grid gap-3 rounded-xl border-2 border-primary/30 bg-card p-4 sm:grid-cols-[2fr_1.5fr_6rem]">
      <label className="block space-y-1 text-sm">
        <span className="font-medium">Tên nhóm *</span>
        <input required autoFocus maxLength={60} className={INPUT} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
      </label>
      <label className="block space-y-1 text-sm">
        <span className="font-medium">Tầng</span>
        <select className={INPUT} value={draft.tier} onChange={(e) => setDraft({ ...draft, tier: e.target.value as SupplierTier })}>
          {SUPPLIER_TIERS.map((t) => (
            <option key={t} value={t}>
              {SUPPLIER_TIER_LABELS[t]}
            </option>
          ))}
        </select>
      </label>
      <label className="block space-y-1 text-sm">
        <span className="font-medium">Thứ tự</span>
        <input type="number" min={0} max={9999} className={INPUT} value={draft.sortOrder} onChange={(e) => setDraft({ ...draft, sortOrder: e.target.value })} />
      </label>
      {draft.id && (
        <label className="inline-flex min-h-8 items-center gap-1.5 text-sm sm:col-span-3">
          <input type="checkbox" checked={!draft.active} onChange={(e) => setDraft({ ...draft, active: !e.target.checked })} /> Ẩn nhóm này khi chọn nhóm cho nhà cung cấp
        </label>
      )}
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800 sm:col-span-3">{error}</p>}
      <div className="flex gap-2 sm:col-span-3">
        <button type="submit" disabled={pending} className="h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">
          {pending ? 'Đang lưu...' : 'Lưu'}
        </button>
        <button type="button" onClick={() => open(null)} className="h-10 rounded-lg border border-border px-4 text-sm">
          Hủy
        </button>
      </div>
    </form>
  )

  return (
    <div className="space-y-6">
      {SUPPLIER_TIERS.map((tier) => (
        <section key={tier} className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold">{SUPPLIER_TIER_LABELS[tier]}</h2>
            <button
              type="button"
              onClick={() => open({ id: null, name: '', tier, sortOrder: nextOrder(tier), active: true })}
              className="inline-flex h-9 items-center gap-1 rounded-lg border border-border bg-card px-3 text-sm font-semibold"
            >
              <Plus className="size-4" aria-hidden /> Thêm nhóm
            </button>
          </div>
          {draft && !draft.id && draft.tier === tier && form}
          <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
            {categories
              .filter((c) => c.tier === tier)
              .map((c) =>
                draft?.id === c.id ? (
                  <li key={c.id} className="p-2">{form}</li>
                ) : (
                  <li key={c.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                    <span className={cn('rounded-full px-2.5 py-0.5', categoryTone(c.key), !c.active && 'opacity-50')}>{c.name}</span>
                    {!c.active && <span className="text-xs font-semibold text-muted-foreground">Đang ẩn</span>}
                    <span className="ml-auto text-muted-foreground">{usage[c.key] ? `${usage[c.key]} nhà cung cấp` : 'Chưa dùng'}</span>
                    <button
                      type="button"
                      aria-label={`Sửa nhóm ${c.name}`}
                      onClick={() => open({ id: c.id, name: c.name, tier: c.tier, sortOrder: String(c.sortOrder), active: c.active })}
                      className="min-h-8 rounded-md border border-border px-2.5 text-xs hover:border-primary"
                    >
                      Sửa
                    </button>
                  </li>
                ),
              )}
          </ul>
        </section>
      ))}
    </div>
  )
}
