'use client'

import { useMemo, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { AlertTriangle, Link2, Plus } from 'lucide-react'
import {
  SUPPLIER_RELATION_LABELS,
  supplierLabel,
  type Supplier,
} from '@/lib/suppliers/schema'
import { findPossibleDuplicates } from '@/lib/suppliers/duplicates'
import { SUPPLIER_TIERS, SUPPLIER_TIER_LABELS, pickableCategories } from '@/lib/suppliers/groups'
import { areaOptions, fromAreaCodes, toAreaCodes } from '@/lib/suppliers/areas'
import type { SupplierLookups } from '@/lib/suppliers/describe'
import { CountryPicker } from '@/components/admin/countries/country-picker'
import { SupplierDirectory } from '@/components/admin/suppliers/supplier-directory'
import { saveSupplierAction } from '@/app/admin/nha-cung-cap/actions'
import { cn } from '@/lib/utils'

const INPUT = 'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary'

type Draft = Record<
  | 'code' | 'fullName' | 'shortName' | 'phone' | 'email' | 'website' | 'directorName' | 'contactName' | 'contactPhone' | 'contactEmail' | 'note'
  | 'taxCode' | 'brandGroup' | 'promoRequirements' | 'address' | 'provinceCode',
  string
> & { status: 'ACTIVE' | 'INACTIVE'; relation: '' | 'DIRECT' | 'AGENT'; serviceTypes: string[]; areas: string[] }

const EMPTY: Draft = {
  code: '', fullName: '', shortName: '', phone: '', email: '', website: '', directorName: '',
  contactName: '', contactPhone: '', contactEmail: '', note: '', status: 'ACTIVE',
  taxCode: '', brandGroup: '', promoRequirements: '', relation: '', serviceTypes: [],
  address: '', provinceCode: '', areas: [],
}

const toDraft = (s: Supplier): Draft => ({
  code: s.code, fullName: s.fullName, shortName: s.shortName ?? '', phone: s.phone ?? '', email: s.email ?? '', website: s.website ?? '',
  directorName: s.directorName ?? '', contactName: s.contactName ?? '', contactPhone: s.contactPhone ?? '', contactEmail: s.contactEmail ?? '',
  note: s.note ?? '', status: s.status,
  taxCode: s.taxCode ?? '', brandGroup: s.brandGroup ?? '', promoRequirements: s.promoRequirements ?? '', relation: s.relation ?? '',
  serviceTypes: s.serviceTypes ?? [],
  address: s.address ?? '', provinceCode: s.provinceCode ?? '', areas: toAreaCodes(s),
})

const FIELDS: { key: Exclude<keyof Draft, 'status' | 'note' | 'relation' | 'serviceTypes' | 'promoRequirements' | 'areas' | 'address' | 'provinceCode'>; label: string; hint?: string; wide?: boolean }[] = [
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

const CONTACT_FIELDS: string[] = ['contactName', 'contactPhone', 'contactEmail']

export function SupplierManager({
  websiteId,
  suppliers,
  canManage,
  canLinkProducts = false,
  standardReady = true,
  reminders = [],
  seesAllProducts = true,
  lookups,
  editId,
}: {
  websiteId: string
  suppliers: Supplier[]
  canManage: boolean
  /** May open "Gắn sản phẩm". */
  canLinkProducts?: boolean
  /** false until SQL 0054: the new fields are shown but not saved. */
  standardReady?: boolean
  /** "Nhắc việc" from supplier documents the person may see. */
  reminders?: { supplierId: string; text: string; tone: 'warn' | 'danger' }[]
  /** false = some products are hidden from this person, so "chưa gắn sản phẩm" is not shown. */
  seesAllProducts?: boolean
  lookups: SupplierLookups
  /** ?sua=<id>, from "Sửa thông tin" on the profile: the form opens at once. */
  editId?: string
}) {
  const router = useRouter()
  const formRef = useRef<HTMLDivElement>(null)
  const startEdit = (s: Supplier) => ({ id: s.id, draft: toDraft(s), lockedCode: (s.tourCount ?? 0) + (s.hotelCount ?? 0) + (s.cruiseCount ?? 0) > 0 })
  const [editing, setEditing] = useState<{ id: string | null; draft: Draft; lockedCode: boolean } | null>(() => {
    const wanted = canManage && editId ? suppliers.find((s) => s.id === editId) : undefined
    return wanted ? startEdit(wanted) : null
  })
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, startTransition] = useTransition()

  function save() {
    if (!editing) return
    startTransition(async () => {
      const result = await saveSupplierAction(websiteId, editing.id, { ...editing.draft, ...fromAreaCodes(editing.draft.areas) })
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
  const places = useMemo(() => areaOptions(lookups.countries, lookups.provinces), [lookups.countries, lookups.provinces])
  const areaNames = useMemo(() => Object.fromEntries(places.map((p) => [p.code, p.code === 'VN' ? 'Cả nước' : p.name])), [places])
  // With SQL 0065 the contacts of a saved supplier are edited on its profile, several at a time.
  const fields = FIELDS.filter((f) => !(lookups.ready && editing?.id && CONTACT_FIELDS.includes(f.key)))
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
      {(canManage || canLinkProducts) && !editing && (
        <div className="flex flex-wrap gap-2">
          {canManage && (
            <button type="button" onClick={() => setEditing({ id: null, draft: EMPTY, lockedCode: false })} className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground">
              <Plus className="h-4 w-4" /> Thêm nhà cung cấp
            </button>
          )}
          {canLinkProducts && (
            <Link href="/admin/nha-cung-cap/gan-san-pham" className="inline-flex h-10 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-semibold">
              <Link2 className="h-4 w-4" /> Gắn cho sản phẩm
            </Link>
          )}
          {canManage && lookups.ready && (
            <Link href="/admin/nha-cung-cap/nhom" className="inline-flex h-10 items-center rounded-lg border border-border bg-card px-4 text-sm font-semibold">
              Sửa danh sách nhóm
            </Link>
          )}
        </div>
      )}

      {editing && (
        <div ref={formRef} className="scroll-mt-20 space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <h2 className="font-semibold">{editing.id ? `Sửa ${editing.draft.code}` : 'Nhà cung cấp mới'}</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            {fields.map((f) => (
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
            {lookups.ready && (
              <>
                <label className="block space-y-1 text-sm sm:col-span-2">
                  <span className="font-medium">Địa chỉ</span>
                  <input className={INPUT} maxLength={300} placeholder="Số nhà, đường, phường xã" value={editing.draft.address} onChange={(e) => set('address', e.target.value)} />
                </label>
                <label className="block space-y-1 text-sm">
                  <span className="font-medium">Tỉnh thành</span>
                  <select className={INPUT} value={editing.draft.provinceCode} onChange={(e) => set('provinceCode', e.target.value)}>
                    <option value="">Chưa chọn</option>
                    {lookups.provinces.map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="sm:col-span-3">
                  <CountryPicker
                    label="Khu vực phục vụ"
                    countries={places}
                    value={editing.draft.areas.map((code) => places.find((p) => p.code === code)?.name ?? code)}
                    onChange={(names) => set('areas', names.map((name) => places.find((p) => p.name === name)?.code ?? name))}
                    placeholder="Gõ tên nước hoặc tỉnh, vd han quoc, nha trang"
                    hint="Chọn nhiều nước, nhiều tỉnh. Phục vụ cả nước thì chọn Việt Nam."
                  />
                </div>
              </>
            )}
            <fieldset className="min-w-0 space-y-2 text-sm sm:col-span-3">
              <legend className="font-medium">Nhóm (chọn nhiều)</legend>
              {SUPPLIER_TIERS.filter((tier) => lookups.categories.some((c) => c.tier === tier)).map((tier) => (
                <div key={tier}>
                  <p className="text-xs text-muted-foreground">{SUPPLIER_TIER_LABELS[tier]}</p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1">
                    {pickableCategories(lookups.categories, editing.draft.serviceTypes)
                      .filter((c) => c.tier === tier)
                      .map((c) => (
                        <label key={c.key} className="inline-flex min-h-8 items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={editing.draft.serviceTypes.includes(c.key)}
                            onChange={(e) =>
                              set('serviceTypes', e.target.checked ? [...editing.draft.serviceTypes, c.key] : editing.draft.serviceTypes.filter((x) => x !== c.key))
                            }
                          />
                          {c.name}
                          {!c.active && ' (đang ẩn)'}
                        </label>
                      ))}
                  </div>
                </div>
              ))}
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
          {lookups.ready && (
            <p className="text-sm text-muted-foreground">
              {editing.id ? (
                <>
                  Đầu mối và điều kiện cọc, hủy sửa ở{' '}
                  <Link href={`/admin/nha-cung-cap/${editing.id}`} className="font-medium text-primary underline">
                    hồ sơ nhà cung cấp
                  </Link>
                  .
                </>
              ) : (
                'Lưu xong, mở hồ sơ để thêm các đầu mối khác và điều kiện cọc, hủy theo từng mảng.'
              )}
            </p>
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

      <SupplierDirectory
        suppliers={suppliers}
        seesAllProducts={seesAllProducts}
        categories={lookups.categories}
        areaNames={areaNames}
        detailsReady={lookups.ready}
        onEdit={
          canManage
            ? (s) => {
                setEditing(startEdit(s))
                // The form opens above the list: bring it into view.
                requestAnimationFrame(() => formRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }))
              }
            : undefined
        }
      />
    </div>
  )
}
