'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { AlertTriangle, FolderOpen, Pencil, Plus } from 'lucide-react'
import {
  SUPPLIER_RELATION_LABELS,
  SUPPLIER_SERVICE_LABELS,
  SUPPLIER_SERVICE_TYPES,
  supplierLabel,
  type Supplier,
  type SupplierServiceType,
} from '@/lib/suppliers/schema'
import { findPossibleDuplicates } from '@/lib/suppliers/duplicates'
import { saveSupplierAction } from '@/app/admin/nha-cung-cap/actions'
import { cn } from '@/lib/utils'

const INPUT = 'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary'

type Draft = Record<
  | 'code' | 'fullName' | 'shortName' | 'phone' | 'email' | 'website' | 'directorName' | 'contactName' | 'contactPhone' | 'contactEmail' | 'note'
  | 'taxCode' | 'brandGroup' | 'promoRequirements',
  string
> & { status: 'ACTIVE' | 'INACTIVE'; relation: '' | 'DIRECT' | 'AGENT'; serviceTypes: SupplierServiceType[] }

const EMPTY: Draft = {
  code: '', fullName: '', shortName: '', phone: '', email: '', website: '', directorName: '',
  contactName: '', contactPhone: '', contactEmail: '', note: '', status: 'ACTIVE',
  taxCode: '', brandGroup: '', promoRequirements: '', relation: '', serviceTypes: [],
}

const toDraft = (s: Supplier): Draft => ({
  code: s.code, fullName: s.fullName, shortName: s.shortName ?? '', phone: s.phone ?? '', email: s.email ?? '', website: s.website ?? '',
  directorName: s.directorName ?? '', contactName: s.contactName ?? '', contactPhone: s.contactPhone ?? '', contactEmail: s.contactEmail ?? '',
  note: s.note ?? '', status: s.status,
  taxCode: s.taxCode ?? '', brandGroup: s.brandGroup ?? '', promoRequirements: s.promoRequirements ?? '', relation: s.relation ?? '',
  serviceTypes: s.serviceTypes ?? [],
})

const FIELDS: { key: Exclude<keyof Draft, 'status' | 'note' | 'relation' | 'serviceTypes' | 'promoRequirements'>; label: string; hint?: string; wide?: boolean }[] = [
  { key: 'code', label: 'Ký hiệu *', hint: '2–10 chữ in hoa. Khách sạn: thương hiệu + nơi, vd VPHL' },
  { key: 'fullName', label: 'Tên đầy đủ *', hint: 'Đúng tên pháp nhân trên hợp đồng / hóa đơn', wide: true },
  { key: 'shortName', label: 'Tên ngắn *', hint: 'Tên giao dịch dùng trong Admin, vd Di Sản Việt' },
  { key: 'taxCode', label: 'Mã số thuế', hint: 'Không trùng giữa các nhà cung cấp' },
  { key: 'brandGroup', label: 'Thương hiệu / tập đoàn', hint: 'vd Vinpearl, Sun Group' },
  { key: 'phone', label: 'Số điện thoại' },
  { key: 'email', label: 'Email' },
  { key: 'website', label: 'Website' },
  { key: 'directorName', label: 'Giám đốc' },
  { key: 'contactName', label: 'Đầu mối liên hệ' },
  { key: 'contactPhone', label: 'SĐT đầu mối' },
  { key: 'contactEmail', label: 'Email đầu mối' },
]

export function SupplierManager({
  websiteId,
  suppliers,
  canManage,
  standardReady = true,
  reminders = [],
}: {
  websiteId: string
  suppliers: Supplier[]
  canManage: boolean
  /** false until SQL 0054: the new fields are shown but not saved. */
  standardReady?: boolean
  /** "Nhắc việc" from supplier documents the person may see. */
  reminders?: { supplierId: string; text: string; tone: 'warn' | 'danger' }[]
}) {
  const router = useRouter()
  const [editing, setEditing] = useState<{ id: string | null; draft: Draft; lockedCode: boolean } | null>(null)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, startTransition] = useTransition()

  function save() {
    if (!editing) return
    startTransition(async () => {
      const result = await saveSupplierAction(websiteId, editing.id, editing.draft)
      if (result.ok) {
        setMessage({ ok: true, text: `Đã lưu nhà cung cấp ${editing.draft.code.toUpperCase()} · ${editing.draft.shortName}.` })
        setEditing(null)
        router.refresh()
      } else setMessage({ ok: false, text: result.message })
    })
  }

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => editing && setEditing({ ...editing, draft: { ...editing.draft, [key]: value } })
  const duplicates = editing
    ? findPossibleDuplicates(
        { fullName: editing.draft.fullName, shortName: editing.draft.shortName, taxCode: editing.draft.taxCode },
        suppliers.map((x) => ({ id: x.id, code: x.code, fullName: x.fullName, shortName: x.shortName, taxCode: x.taxCode })),
        editing.id,
      )
    : []
  const byId = new Map(suppliers.map((x) => [x.id, x]))

  return (
    <div className="space-y-4">
      {message && <p className={cn('rounded-lg p-3 text-sm', message.ok ? 'bg-success/10 text-success' : 'bg-red-50 text-red-800')}>{message.text}</p>}
      {!standardReady && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          Mã số thuế, loại dịch vụ, quan hệ, thương hiệu và yêu cầu quảng bá chưa lưu được: cần chạy SQL 0054 trên database.
        </p>
      )}
      {reminders.length > 0 && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-amber-900">
            <AlertTriangle className="h-4 w-4" /> Nhắc việc
          </h2>
          <ul className="mt-2 space-y-1 text-sm">
            {reminders.map((r, i) => {
              const sup = byId.get(r.supplierId)
              return (
                <li key={i} className={r.tone === 'danger' ? 'text-red-800' : 'text-amber-900'}>
                  •{' '}
                  {sup && (
                    <Link href={`/admin/nha-cung-cap/${sup.id}`} className="font-semibold underline">
                      {supplierLabel(sup)}
                    </Link>
                  )}
                  : {r.text}
                </li>
              )
            })}
          </ul>
        </section>
      )}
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
                  <span className="text-xs text-muted-foreground">Đã có tour / khách sạn mang mã này, không đổi được.</span>
                ) : (
                  f.hint && <span className="text-xs text-muted-foreground">{f.hint}</span>
                )}
              </label>
            ))}
            <label className="block space-y-1 text-sm">
              <span className="font-medium">Quan hệ</span>
              <select className={INPUT} value={editing.draft.relation} onChange={(e) => set('relation', e.target.value as Draft['relation'])}>
                <option value="">Chưa chọn</option>
                <option value="DIRECT">{SUPPLIER_RELATION_LABELS.DIRECT}</option>
                <option value="AGENT">{SUPPLIER_RELATION_LABELS.AGENT}</option>
              </select>
            </label>
            <fieldset className="min-w-0 space-y-1 text-sm sm:col-span-3">
              <legend className="font-medium">Loại dịch vụ (chọn nhiều)</legend>
              <div className="flex flex-wrap gap-3 pt-1">
                {SUPPLIER_SERVICE_TYPES.map((t) => (
                  <label key={t} className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={editing.draft.serviceTypes.includes(t)}
                      onChange={(e) =>
                        set('serviceTypes', e.target.checked ? [...editing.draft.serviceTypes, t] : editing.draft.serviceTypes.filter((x) => x !== t))
                      }
                    />
                    {SUPPLIER_SERVICE_LABELS[t]}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="block space-y-1 text-sm">
              <span className="font-medium">Trạng thái</span>
              <select className={INPUT} value={editing.draft.status} onChange={(e) => set('status', e.target.value as Draft['status'])}>
                <option value="ACTIVE">Đang dùng</option>
                <option value="INACTIVE">Ngừng dùng</option>
              </select>
            </label>
            <label className="block space-y-1 text-sm sm:col-span-3">
              <span className="font-medium">Yêu cầu quảng bá của nhà cung cấp</span>
              <textarea
                rows={2}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                placeholder="vd phải ghi 5 sao; gửi khách sạn duyệt chữ và ảnh trước khi đăng; chỉ dùng ảnh khách sạn cấp"
                value={editing.draft.promoRequirements}
                onChange={(e) => set('promoRequirements', e.target.value)}
              />
            </label>
            <label className="block space-y-1 text-sm sm:col-span-3">
              <span className="font-medium">Ghi chú nội bộ</span>
              <textarea rows={3} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" value={editing.draft.note} onChange={(e) => set('note', e.target.value)} />
            </label>
          </div>
          {duplicates.length > 0 && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              <b>Có thể trùng:</b>{' '}
              {duplicates.map((d, i) => (
                <span key={d.id}>
                  {i > 0 && ', '}
                  <Link href={`/admin/nha-cung-cap/${d.id}`} className="font-semibold underline">
                    {d.label}
                  </Link>{' '}
                  ({d.reason === 'tax_code' ? 'cùng mã số thuế' : 'tên gần giống'})
                </span>
              ))}
              . Mở hồ sơ cũ thay vì tạo mới nếu là cùng một đơn vị.
            </div>
          )}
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
              <th className="px-4 py-3">Nhà cung cấp</th>
              <th className="px-4 py-3">Dịch vụ</th>
              <th className="px-4 py-3">Liên hệ</th>
              <th className="px-4 py-3">Đầu mối</th>
              <th className="px-4 py-3">Đang dùng</th>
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
                <td className="px-4 py-3">
                  <Link href={`/admin/nha-cung-cap/${s.id}`} className="font-semibold hover:underline">
                    <span className="font-mono">{s.code}</span> · {s.shortName || <span className="text-amber-700">chưa có tên ngắn</span>}
                  </Link>
                  <div className="text-xs text-muted-foreground">
                    {[
                      s.fullName,
                      s.taxCode && `MST ${s.taxCode}`,
                      s.relation && SUPPLIER_RELATION_LABELS[s.relation],
                      s.brandGroup,
                      s.directorName && `GĐ: ${s.directorName}`,
                      s.status === 'INACTIVE' && 'Ngừng dùng',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                </td>
                <td className="px-4 py-3 text-xs">{(s.serviceTypes ?? []).map((t) => SUPPLIER_SERVICE_LABELS[t]).join(', ') || '—'}</td>
                <td className="px-4 py-3 text-xs">{[s.phone, s.email, s.website].filter(Boolean).join(' · ') || '—'}</td>
                <td className="px-4 py-3 text-xs">{[s.contactName, s.contactPhone, s.contactEmail].filter(Boolean).join(' · ') || '—'}</td>
                <td className="px-4 py-3 text-xs">
                  {[s.tourCount ? `${s.tourCount} tour` : '', s.hotelCount ? `${s.hotelCount} khách sạn` : ''].filter(Boolean).join(' · ') || '—'}
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex justify-end gap-1.5">
                  <Link href={`/admin/nha-cung-cap/${s.id}`} className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-border px-2 py-1 text-xs">
                    <FolderOpen className="h-3.5 w-3.5" /> Hồ sơ
                  </Link>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => setEditing({ id: s.id, draft: toDraft(s), lockedCode: (s.tourCount ?? 0) > 0 || (s.hotelCount ?? 0) > 0 })}
                      className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs"
                    >
                      <Pencil className="h-3.5 w-3.5" /> Sửa
                    </button>
                  )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
