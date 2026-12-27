'use client'

import { useState, useTransition } from 'react'
import { Plus, Trash2, Wand2 } from 'lucide-react'
import { codeOfMainCountry, mainCountryGroups, suggestMainCountry } from '@/lib/countries/tour-code'
import type { SharedCountry } from '@/lib/countries/model'
import { describeGroupDiscount, kidPolicyLines } from '@/lib/group-tours/pricing'
import type { GroupDiscount, GroupDiscountMode } from '@/modules/group-tours/schemas/group-tour.schema'
import { suggestInternalCodeAction } from '@/app/admin/tour-ghep/actions'

const INPUT = 'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary disabled:opacity-70'

export type SupplierOption = { id: string; code: string; fullName: string; status: 'ACTIVE' | 'INACTIVE' }

/** Form state (strings while typing). */
export type PricingPolicyForm = {
  childPercent: string
  infantPercent: string
  infantAgeUnder: string
  childAgeUnder: string
  discounts: { key: string; mode: GroupDiscountMode; minGuests: string; amount: string; note: string }[]
  supplierId: string
  internalCode: string
}

let seq = 0
const key = () => `gd-${++seq}`
const str = (v: number | undefined) => (v === undefined ? '' : String(v))
const int = (v: string) => {
  const n = Number.parseInt(v.replace(/\D/g, ''), 10)
  return Number.isFinite(n) ? n : undefined
}

export function toPricingPolicyForm(tour?: {
  childPercent?: number
  infantPercent?: number
  infantAgeUnder?: number
  childAgeUnder?: number
  groupDiscounts?: GroupDiscount[]
  supplierId?: string
  internalCode?: string
}): PricingPolicyForm {
  return {
    childPercent: str(tour?.childPercent),
    infantPercent: str(tour?.infantPercent),
    infantAgeUnder: str(tour?.infantAgeUnder ?? 2),
    childAgeUnder: str(tour?.childAgeUnder ?? 12),
    discounts: (tour?.groupDiscounts ?? []).map((d) => ({ key: key(), mode: d.mode, minGuests: String(d.minGuests), amount: String(d.amount), note: d.note ?? '' })),
    supplierId: tour?.supplierId ?? '',
    internalCode: tour?.internalCode ?? '',
  }
}

/** Fields for the save payload; nothing at all before migration 0052 (pricingReady false). */
export function pricingPolicyPayload(form: PricingPolicyForm, pricingReady: boolean) {
  if (!pricingReady) return {}
  return {
    childPercent: int(form.childPercent),
    infantPercent: form.infantPercent.trim() === '' ? undefined : int(form.infantPercent),
    infantAgeUnder: int(form.infantAgeUnder),
    childAgeUnder: int(form.childAgeUnder),
    groupDiscounts: form.discounts
      .map((d) => ({ mode: d.mode, minGuests: int(d.minGuests) ?? 0, amount: int(d.amount) ?? 0, note: d.note.trim() || undefined }))
      .filter((d) => d.minGuests > 0 && d.amount > 0),
    supplierId: form.supplierId || undefined,
    internalCode: form.internalCode || undefined,
  }
}

/**
 * Admin block "Giá trẻ em, ưu đãi nhóm và mã nội bộ" (migration 0052).
 * The supplier is staff-only; the tour code, % and ưu đãi nhóm show on the web.
 */
export function PricingPolicyEditor({
  value,
  onChange,
  websiteId,
  suppliers,
  canPickSupplier,
  lockedCode,
  readOnly,
  countries,
  domestic,
  sharedCountries = null,
}: {
  value: PricingPolicyForm
  onChange: (next: PricingPolicyForm) => void
  websiteId: string
  suppliers: SupplierOption[]
  canPickSupplier: boolean
  /** The code was saved already: it never changes. */
  lockedCode: boolean
  readOnly: boolean
  /** The tour's "Quốc gia / tỉnh", to pick the main country for staff. */
  countries: string[]
  domestic: boolean
  /** The shared list; null before migration 0067, then the built-in codes are offered. */
  sharedCountries?: SharedCountry[] | null
}) {
  const [pickedCountry, setCountry] = useState<string | null>(null)
  // A saved code shows its own country, not a new suggestion.
  const savedCode = lockedCode ? value.internalCode.split('_').at(-2) : undefined
  const country = savedCode ?? pickedCountry ?? suggestMainCountry(sharedCountries, countries, domestic)
  const [codeError, setCodeError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const set = (patch: Partial<PricingPolicyForm>) => onChange({ ...value, ...patch })
  const setDiscount = (k: string, patch: Partial<PricingPolicyForm['discounts'][number]>) =>
    set({ discounts: value.discounts.map((d) => (d.key === k ? { ...d, ...patch } : d)) })
  const supplier = suppliers.find((s) => s.id === value.supplierId)
  const preview = pricingPolicyPayload(value, true)

  function makeCode() {
    setCodeError(null)
    if (!supplier && !country) return setCodeError('Chọn nhà cung cấp và nước chính trước.')
    if (!supplier) return setCodeError('Chọn nhà cung cấp trước.')
    if (!country) return setCodeError('Chọn nước chính trước.')
    const countryCode = codeOfMainCountry(sharedCountries, country)
    if (!countryCode) return setCodeError('Nước này chưa có mã. Thêm mã ở Admin → Danh mục nước rồi thử lại.')
    startTransition(async () => {
      const result = await suggestInternalCodeAction(websiteId, supplier.code, countryCode)
      if (result.ok) set({ internalCode: result.code })
      else setCodeError(result.message)
    })
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-4">
        <label className="block space-y-1 text-sm">
          <span className="font-medium">Trẻ em (% giá người lớn)</span>
          <input className={INPUT} inputMode="numeric" placeholder="VD 90" value={value.childPercent} disabled={readOnly} onChange={(e) => set({ childPercent: e.target.value })} />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium">Em bé (% giá người lớn)</span>
          <input className={INPUT} inputMode="numeric" placeholder="VD 20, miễn phí = 0" value={value.infantPercent} disabled={readOnly} onChange={(e) => set({ infantPercent: e.target.value })} />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium">Em bé: dưới (tuổi)</span>
          <input className={INPUT} inputMode="numeric" value={value.infantAgeUnder} disabled={readOnly} onChange={(e) => set({ infantAgeUnder: e.target.value })} />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium">Trẻ em: dưới (tuổi)</span>
          <input className={INPUT} inputMode="numeric" value={value.childAgeUnder} disabled={readOnly} onChange={(e) => set({ childAgeUnder: e.target.value })} />
        </label>
      </div>
      {kidPolicyLines(preview).length > 0 && (
        <p className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
          Web sẽ ghi: {kidPolicyLines(preview).join(' ')} Ngày nào đã nhập giá trẻ em riêng thì giữ giá đó; còn lại hệ thống tự nhân từ giá người lớn, làm tròn lên hàng nghìn.
        </p>
      )}

      <div className="space-y-2">
        <div className="text-sm font-medium">Ưu đãi nhóm</div>
        <p className="text-xs text-muted-foreground">
          Hai kiểu: giảm cho từng khách (vd từ 2 khách, mỗi khách giảm 500.000đ) hoặc giảm cho cả đoàn (vd đoàn từ 10 khách giảm 2.000.000đ). Một booking
          chỉ hưởng mức có lợi nhất, không cộng dồn.
        </p>
        {value.discounts.map((d) => (
          <div key={d.key} className="grid items-center gap-2 sm:grid-cols-[180px_120px_160px_1fr_auto]">
            <select className={INPUT} value={d.mode} disabled={readOnly} onChange={(e) => setDiscount(d.key, { mode: e.target.value as GroupDiscountMode })}>
              <option value="PER_GUEST">Giảm mỗi khách</option>
              <option value="PER_GROUP">Giảm cả đoàn</option>
            </select>
            <input className={INPUT} inputMode="numeric" placeholder="Từ ... khách" value={d.minGuests} disabled={readOnly} onChange={(e) => setDiscount(d.key, { minGuests: e.target.value })} />
            <input className={INPUT} inputMode="numeric" placeholder="Số tiền giảm" value={d.amount} disabled={readOnly} onChange={(e) => setDiscount(d.key, { amount: e.target.value })} />
            <input className={INPUT} placeholder="Ghi chú (không bắt buộc)" value={d.note} disabled={readOnly} onChange={(e) => setDiscount(d.key, { note: e.target.value })} />
            {!readOnly && (
              <button type="button" aria-label="Xóa ưu đãi" onClick={() => set({ discounts: value.discounts.filter((x) => x.key !== d.key) })} className="rounded-md p-2 text-red-700 hover:bg-red-50">
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        ))}
        {preview.groupDiscounts && preview.groupDiscounts.length > 0 && (
          <ul className="list-disc pl-5 text-xs text-muted-foreground">
            {preview.groupDiscounts.map((d, i) => (
              <li key={i}>{describeGroupDiscount(d)}</li>
            ))}
          </ul>
        )}
        {!readOnly && value.discounts.length < 10 && (
          <button
            type="button"
            onClick={() => set({ discounts: [...value.discounts, { key: key(), mode: 'PER_GUEST', minGuests: '2', amount: '500000', note: '' }] })}
            className="inline-flex items-center gap-1 rounded-md border border-border px-3 py-1.5 text-xs font-medium"
          >
            <Plus className="h-3.5 w-3.5" /> Thêm ưu đãi nhóm
          </button>
        )}
      </div>

      <div className="space-y-2 rounded-xl border border-dashed border-amber-300 bg-amber-50/50 p-4">
        <div className="text-sm font-medium">Nhà cung cấp và mã tour <span className="text-xs font-normal text-amber-800">(mã tour hiện ra web cho khách, tên nhà cung cấp chỉ nhân viên thấy)</span></div>
        {canPickSupplier ? (
          <div className="grid gap-3 sm:grid-cols-[1fr_200px_auto_220px]">
            <select className={INPUT} value={value.supplierId} disabled={readOnly || lockedCode} onChange={(e) => set({ supplierId: e.target.value })}>
              <option value="">Chưa chọn nhà cung cấp</option>
              {suppliers
                .filter((s) => s.status === 'ACTIVE' || s.id === value.supplierId)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} · {s.fullName}
                  </option>
                ))}
            </select>
            <select className={INPUT} value={country} disabled={readOnly || lockedCode} onChange={(e) => setCountry(e.target.value)}>
              <option value="">Nước chính...</option>
              {savedCode && <option value={savedCode}>{savedCode}</option>}
              {mainCountryGroups(sharedCountries, country).map(({ group, items }) => (
                <optgroup key={group} label={group}>
                  {items.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label} · {c.code ?? 'chưa có mã'}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <button
              type="button"
              disabled={readOnly || lockedCode || pending}
              onClick={makeCode}
              className="inline-flex h-10 items-center gap-1 rounded-lg border border-border bg-background px-3 text-sm font-medium disabled:opacity-50"
            >
              <Wand2 className="h-4 w-4" /> {pending ? 'Đang tạo...' : 'Tạo mã'}
            </button>
            <div className="flex h-10 items-center rounded-lg border border-border bg-background px-3 font-mono text-sm font-bold">{value.internalCode || '—'}</div>
          </div>
        ) : (
          <p className="text-sm">
            Mã tour: <span className="font-mono font-bold">{value.internalCode || 'chưa có'}</span>
            <span className="ml-2 text-xs text-muted-foreground">(người có quyền xem nhà cung cấp mới chọn được)</span>
          </p>
        )}
        {codeError && <p className="text-xs text-red-700">{codeError}</p>}
        <p className="text-xs text-muted-foreground">
          Mã có dạng MV_KÝ HIỆU NCC_NƯỚC_SỐ, vd MV_DSV_TQ_001. Chữ MV do hệ thống tự thêm, không sửa được. Nước chính tự chọn theo ô Quốc gia, sửa được; mã của từng nước nằm ở Admin → Danh mục nước. Đã lưu thì mã giữ nguyên.
        </p>
      </div>
    </div>
  )
}
