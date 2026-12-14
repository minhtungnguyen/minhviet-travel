'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Pencil, Plus } from 'lucide-react'
import type { Supplier } from '@/lib/suppliers/schema'
import { saveSupplierAction } from '@/app/admin/nha-cung-cap/actions'
import { cn } from '@/lib/utils'

const INPUT = 'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary'

type Draft = Record<
  'code' | 'fullName' | 'shortName' | 'phone' | 'email' | 'website' | 'directorName' | 'contactName' | 'contactPhone' | 'contactEmail' | 'note',
  string
> & { status: 'ACTIVE' | 'INACTIVE' }

const EMPTY: Draft = {
  code: '', fullName: '', shortName: '', phone: '', email: '', website: '', directorName: '',
  contactName: '', contactPhone: '', contactEmail: '', note: '', status: 'ACTIVE',
}

const toDraft = (s: Supplier): Draft => ({
  code: s.code, fullName: s.fullName, shortName: s.shortName ?? '', phone: s.phone ?? '', email: s.email ?? '', website: s.website ?? '',
  directorName: s.directorName ?? '', contactName: s.contactName ?? '', contactPhone: s.contactPhone ?? '', contactEmail: s.contactEmail ?? '',
  note: s.note ?? '', status: s.status,
})

const FIELDS: { key: Exclude<keyof Draft, 'status' | 'note'>; label: string; hint?: string; wide?: boolean }[] = [
  { key: 'code', label: 'Ký hiệu *', hint: '2–10 chữ in hoa, vd DSV' },
  { key: 'fullName', label: 'Tên đầy đủ *', wide: true },
  { key: 'shortName', label: 'Tên viết tắt' },
  { key: 'phone', label: 'Số điện thoại' },
  { key: 'email', label: 'Email' },
  { key: 'website', label: 'Website' },
  { key: 'directorName', label: 'Giám đốc' },
  { key: 'contactName', label: 'Đầu mối liên hệ' },
  { key: 'contactPhone', label: 'SĐT đầu mối' },
  { key: 'contactEmail', label: 'Email đầu mối' },
]

export function SupplierManager({ websiteId, suppliers, canManage }: { websiteId: string; suppliers: Supplier[]; canManage: boolean }) {
  const router = useRouter()
  const [editing, setEditing] = useState<{ id: string | null; draft: Draft; lockedCode: boolean } | null>(null)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, startTransition] = useTransition()

  function save() {
    if (!editing) return
    startTransition(async () => {
      const result = await saveSupplierAction(websiteId, editing.id, editing.draft)
      if (result.ok) {
        setMessage({ ok: true, text: `Đã lưu nhà cung cấp ${editing.draft.code.toUpperCase()}.` })
        setEditing(null)
        router.refresh()
      } else setMessage({ ok: false, text: result.message })
    })
  }

  const set = (key: keyof Draft, value: string) => editing && setEditing({ ...editing, draft: { ...editing.draft, [key]: value } })

  return (
    <div className="space-y-4">
      {message && <p className={cn('rounded-lg p-3 text-sm', message.ok ? 'bg-success/10 text-success' : 'bg-red-50 text-red-800')}>{message.text}</p>}
      {canManage && !editing && (
        <button type="button" onClick={() => setEditing({ id: null, draft: EMPTY, lockedCode: false })} className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground">
          <Plus className="h-4 w-4" /> Thêm nhà cung cấp
        </button>
      )}

      {editing && (
        <div className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <h2 className="font-semibold">{editing.id ? `Sửa ${editing.draft.code}` : 'Nhà cung cấp mới'}</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            {FIELDS.map((f) => (
              <label key={f.key} className={cn('block space-y-1 text-sm', f.wide && 'sm:col-span-2')}>
                <span className="font-medium">{f.label}</span>
                <input
                  className={INPUT}
                  value={editing.draft[f.key]}
                  disabled={f.key === 'code' && editing.lockedCode}
                  onChange={(e) => set(f.key, f.key === 'code' ? e.target.value.toUpperCase() : e.target.value)}
                />
                {f.key === 'code' && editing.lockedCode ? (
                  <span className="text-xs text-muted-foreground">Đã có tour mang mã này, không đổi được.</span>
                ) : (
                  f.hint && <span className="text-xs text-muted-foreground">{f.hint}</span>
                )}
              </label>
            ))}
            <label className="block space-y-1 text-sm">
              <span className="font-medium">Trạng thái</span>
              <select className={INPUT} value={editing.draft.status} onChange={(e) => set('status', e.target.value)}>
                <option value="ACTIVE">Đang dùng</option>
                <option value="INACTIVE">Ngừng dùng</option>
              </select>
            </label>
            <label className="block space-y-1 text-sm sm:col-span-3">
              <span className="font-medium">Ghi chú nội bộ</span>
              <textarea rows={3} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" value={editing.draft.note} onChange={(e) => set('note', e.target.value)} />
            </label>
          </div>
          <div className="flex gap-2">
            <button type="button" disabled={pending} onClick={save} className="h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">
              {pending ? 'Đang lưu...' : 'Lưu'}
            </button>
            <button type="button" onClick={() => setEditing(null)} className="h-10 rounded-lg border border-border px-4 text-sm">
              Hủy
            </button>
          </div>
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Ký hiệu</th>
              <th className="px-4 py-3">Tên đầy đủ</th>
              <th className="px-4 py-3">Liên hệ</th>
              <th className="px-4 py-3">Đầu mối</th>
              <th className="px-4 py-3">Tour</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {suppliers.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                  Chưa có nhà cung cấp nào. {canManage ? 'Bấm "Thêm nhà cung cấp" để khai.' : ''}
                </td>
              </tr>
            )}
            {suppliers.map((s) => (
              <tr key={s.id} className={cn('border-t border-border', s.status === 'INACTIVE' && 'opacity-60')}>
                <td className="px-4 py-3 font-mono font-bold">{s.code}</td>
                <td className="px-4 py-3">
                  <div className="font-medium">{s.fullName}</div>
                  <div className="text-xs text-muted-foreground">
                    {[s.shortName, s.directorName && `GĐ: ${s.directorName}`, s.status === 'INACTIVE' && 'Ngừng dùng'].filter(Boolean).join(' · ')}
                  </div>
                </td>
                <td className="px-4 py-3 text-xs">{[s.phone, s.email, s.website].filter(Boolean).join(' · ') || '—'}</td>
                <td className="px-4 py-3 text-xs">{[s.contactName, s.contactPhone, s.contactEmail].filter(Boolean).join(' · ') || '—'}</td>
                <td className="px-4 py-3">{s.tourCount ?? 0}</td>
                <td className="px-4 py-3 text-right">
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => setEditing({ id: s.id, draft: toDraft(s), lockedCode: (s.tourCount ?? 0) > 0 })}
                      className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs"
                    >
                      <Pencil className="h-3.5 w-3.5" /> Sửa
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
