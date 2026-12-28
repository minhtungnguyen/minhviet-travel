'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition, type ReactNode } from 'react'
import { ArrowLeft, Plus, Trash2 } from 'lucide-react'
import { deleteComboAction, saveComboAction } from '@/app/admin/combo/actions'
import type { SupplierPick } from '@/app/admin/combo/load'
import { GalleryEditor } from '@/components/admin/group-tours/gallery-editor'
import { CARD, COMBO_STATUS, COMPONENT_LABELS, INPUT, PRIMARY, SECONDARY } from '@/components/admin/scheduled-combos/labels'
import { comboHref } from '@/lib/scheduled-combos/derive'
import { COMBO_COMPONENTS, type AgeBand, type ComboComponent, type ComboStatus, type PriceClass, type StaffCombo } from '@/lib/scheduled-combos/schema'
import { slugify } from '@/lib/showroom/showroom-form-codec'

const LINE_FIELDS = [
  ['highlights', 'Điểm nổi bật', 'Mỗi dòng một ý'],
  ['includes', 'Đã gồm', 'Vé máy bay khứ hồi'],
  ['excludes', 'Chưa gồm', 'Chi phí cá nhân'],
  ['notes', 'Lưu ý', 'Hành lý theo quy định của hãng hàng không'],
  ['cancellationPolicy', 'Điều kiện đổi, hủy', 'Kiểm tra lại với nhà cung cấp trước khi đăng'],
] as const
type LineKey = (typeof LINE_FIELDS)[number][0]

type State = Omit<StaffCombo, 'id' | 'departures' | 'seatsCheckedAt' | LineKey | 'priceClasses'> & {
  priceClasses: (Omit<PriceClass, 'match'> & { match: string })[]
} & Record<LineKey, string>

const EMPTY: State = {
  slug: '',
  name: '',
  summary: '',
  destination: '',
  components: ['FLIGHT', 'HOTEL'],
  priceClasses: [{ key: 'h3', label: 'Khách sạn 3 sao', match: '3*, 3 sao' }],
  ageBands: [
    { key: 'adult', label: 'Người lớn', minAge: 12, maxAge: 120 },
    { key: 'child', label: 'Trẻ em 6–11 tuổi', minAge: 6, maxAge: 11 },
    { key: 'small', label: 'Trẻ em 2–5 tuổi', minAge: 2, maxAge: 5 },
  ],
  gallery: [],
  lowSeatThreshold: 10,
  bookingCutoffDays: 2,
  seatsFreshHours: 24,
  isFeatured: false,
  position: 0,
  status: 'DRAFT',
  highlights: '',
  includes: '',
  excludes: '',
  notes: '',
  cancellationPolicy: '',
}

function fromCombo(c: StaffCombo): State {
  const text = Object.fromEntries(LINE_FIELDS.map(([k]) => [k, c[k].join('\n')])) as Record<LineKey, string>
  return { ...c, ...text, priceClasses: c.priceClasses.map((p) => ({ ...p, match: p.match.join(', ') })) }
}

const lines = (v: string) => v.split('\n').map((s) => s.trim()).filter(Boolean)
const blank = (v?: string) => v?.trim() || undefined

function toInput(s: State) {
  return {
    ...s,
    ...Object.fromEntries(LINE_FIELDS.map(([k]) => [k, lines(s[k])])),
    departureCity: blank(s.departureCity),
    carrier: blank(s.carrier),
    seoTitle: blank(s.seoTitle),
    seoDescription: blank(s.seoDescription),
    supplierId: blank(s.supplierId),
    sourceMatch: blank(s.sourceMatch),
    internalNote: blank(s.internalNote),
    priceClasses: s.priceClasses.map((p) => ({ ...p, detail: blank(p.detail), match: p.match.split(',').map((x) => x.trim()).filter(Boolean) })),
  }
}

function Field({ label, hint, children, wide }: { label: string; hint?: string; children: ReactNode; wide?: boolean }) {
  return (
    <label className={`block space-y-1 ${wide ? 'sm:col-span-2' : ''}`}>
      <span className="text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
    </label>
  )
}

/** Combo details. `children` (dates and file uploads) sit between the header and the details. */
export function ComboForm({ combo, suppliers, canEdit, canPublish, children }: { combo?: StaffCombo; suppliers: SupplierPick[] | null; canEdit: boolean; canPublish: boolean; children?: ReactNode }) {
  const router = useRouter()
  const [state, setState] = useState<State>(() => (combo ? fromCombo(combo) : EMPTY))
  const [message, setMessage] = useState<{ ok: boolean; text: string }>()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [pending, start] = useTransition()
  const set = (patch: Partial<State>) => setState((s) => ({ ...s, ...patch }))
  const setClass = (i: number, patch: Partial<State['priceClasses'][number]>) => set({ priceClasses: state.priceClasses.map((p, j) => (j === i ? { ...p, ...patch } : p)) })
  const setBand = (i: number, patch: Partial<AgeBand>) => set({ ageBands: state.ageBands.map((b, j) => (j === i ? { ...b, ...patch } : b)) })
  const text = (k: 'name' | 'slug' | 'summary' | 'departureCity' | 'destination' | 'carrier' | 'sourceMatch' | 'internalNote' | 'seoTitle' | 'seoDescription') => ({
    className: INPUT,
    disabled: !canEdit,
    value: state[k] ?? '',
    onChange: (e: { target: { value: string } }) => set({ [k]: e.target.value }),
  })
  const number = (k: 'lowSeatThreshold' | 'bookingCutoffDays' | 'seatsFreshHours' | 'position') => ({
    type: 'number',
    className: INPUT,
    disabled: !canEdit,
    value: state[k],
    onChange: (e: { target: { value: string } }) => set({ [k]: Number(e.target.value) }),
  })

  const save = () =>
    start(async () => {
      const result = await saveComboAction(combo?.id ?? null, toInput(state))
      if (!result.ok) return setMessage({ ok: false, text: result.message })
      setMessage({ ok: true, text: 'Đã lưu.' })
      if (!combo && result.id) router.push(`/admin/combo/${result.id}`)
      else router.refresh()
    })
  const remove = () =>
    start(async () => {
      const result = await deleteComboAction(combo!.id)
      if (result.ok) router.push('/admin/combo')
      else setMessage({ ok: false, text: result.message })
    })

  const saveBar = canEdit && (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" onClick={save} disabled={pending} className={PRIMARY}>{pending ? 'Đang lưu…' : 'Lưu thông tin combo'}</button>
      {message && <p role="status" className={`text-sm ${message.ok ? 'text-emerald-700' : 'text-red-700'}`}>{message.text}</p>}
    </div>
  )

  return (
    <div className="max-w-6xl space-y-6">
      <div className="space-y-2">
        <Link href="/admin/combo" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"><ArrowLeft className="size-4" /> Combo du lịch</Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-2xl font-bold">{combo?.name ?? 'Thêm combo'}</h1>
          {combo && <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${COMBO_STATUS[combo.status].className}`}>{COMBO_STATUS[combo.status].label}</span>}
          {combo?.status === 'PUBLISHED' && <a href={comboHref(combo.slug)} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-primary hover:underline">Xem trên web</a>}
        </div>
        {combo && !canEdit && <p className="rounded-lg bg-warning/15 px-4 py-3 text-sm">Bạn chỉ xem được combo này. Combo đang hiển thị trên web cần quản lý sửa và duyệt giá.</p>}
      </div>

      {children}

      <section className={CARD}>
        <h2 className="font-display text-lg font-bold">Thông tin chính</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Tên combo" wide>
            <input {...text('name')} onBlur={() => !state.slug && set({ slug: slugify(state.name) })} />
          </Field>
          <Field label="Đường dẫn" hint={`minhviettravel.com${comboHref(state.slug || '...')}`}><input {...text('slug')} /></Field>
          <Field label="Hãng bay hoặc đơn vị vận chuyển"><input {...text('carrier')} /></Field>
          <Field label="Khởi hành từ" hint="Để trống nếu combo không có vé máy bay"><input {...text('departureCity')} /></Field>
          <Field label="Điểm đến"><input {...text('destination')} /></Field>
          <Field label="Giới thiệu ngắn" wide><textarea rows={2} {...text('summary')} /></Field>
        </div>
        <fieldset className="space-y-2" disabled={!canEdit}>
          <legend className="text-sm font-medium">Combo gồm</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {COMBO_COMPONENTS.map((c: ComboComponent) => (
              <label key={c} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={state.components.includes(c)} onChange={(e) => set({ components: e.target.checked ? [...state.components, c] : state.components.filter((x) => x !== c) })} />
                {COMPONENT_LABELS[c]}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Trạng thái" hint={canPublish ? undefined : 'Quản lý mới đăng được lên web'}>
            <select className={INPUT} disabled={!canEdit} value={state.status} onChange={(e) => set({ status: e.target.value as ComboStatus })}>
              {(Object.keys(COMBO_STATUS) as ComboStatus[]).map((s) => <option key={s} value={s} disabled={s === 'PUBLISHED' && !canPublish}>{COMBO_STATUS[s].label}</option>)}
            </select>
          </Field>
          <Field label="Thứ tự hiển thị" hint="Số nhỏ đứng trước"><input {...number('position')} /></Field>
        </div>
      </section>

      <section className={CARD}>
        <h2 className="font-display text-lg font-bold">Hạng giá và nhóm tuổi</h2>
        <p className="text-sm text-muted-foreground">Mã dùng để ghép với bảng giá. Đổi mã sau khi đã có lịch thì giá cũ của mã đó không còn hiện trên web.</p>
        <div className="space-y-3">
          {state.priceClasses.map((p, i) => (
            <div key={i} className="grid items-end gap-2 rounded-lg bg-secondary/40 p-3 sm:grid-cols-[6rem_1fr_1.4fr_1fr_auto]">
              <Field label="Mã"><input className={INPUT} disabled={!canEdit} value={p.key} onChange={(e) => setClass(i, { key: e.target.value })} /></Field>
              <Field label="Tên hạng"><input className={INPUT} disabled={!canEdit} value={p.label} onChange={(e) => setClass(i, { label: e.target.value })} /></Field>
              <Field label="Khách sạn cụ thể"><input className={INPUT} disabled={!canEdit} value={p.detail ?? ''} onChange={(e) => setClass(i, { detail: e.target.value })} /></Field>
              <Field label="Chữ trong cột Excel"><input className={INPUT} disabled={!canEdit} value={p.match} placeholder="4*, 4 sao" onChange={(e) => setClass(i, { match: e.target.value })} /></Field>
              {canEdit && <button type="button" aria-label={`Bỏ hạng ${p.label}`} className={SECONDARY} onClick={() => set({ priceClasses: state.priceClasses.filter((_, j) => j !== i) })}><Trash2 className="size-4" /></button>}
            </div>
          ))}
          {canEdit && <button type="button" className={SECONDARY} onClick={() => set({ priceClasses: [...state.priceClasses, { key: '', label: '', match: '' }] })}><Plus className="size-4" /> Thêm hạng giá</button>}
        </div>
        <div className="space-y-3">
          {state.ageBands.map((b, i) => (
            <div key={i} className="grid items-end gap-2 rounded-lg bg-secondary/40 p-3 sm:grid-cols-[6rem_1fr_7rem_7rem_auto]">
              <Field label="Mã"><input className={INPUT} disabled={!canEdit} value={b.key} onChange={(e) => setBand(i, { key: e.target.value })} /></Field>
              <Field label="Nhóm tuổi"><input className={INPUT} disabled={!canEdit} value={b.label} onChange={(e) => setBand(i, { label: e.target.value })} /></Field>
              <Field label="Từ tuổi"><input type="number" className={INPUT} disabled={!canEdit} value={b.minAge} onChange={(e) => setBand(i, { minAge: Number(e.target.value) })} /></Field>
              <Field label="Đến tuổi"><input type="number" className={INPUT} disabled={!canEdit} value={b.maxAge} onChange={(e) => setBand(i, { maxAge: Number(e.target.value) })} /></Field>
              {canEdit && <button type="button" aria-label={`Bỏ nhóm ${b.label}`} className={SECONDARY} onClick={() => set({ ageBands: state.ageBands.filter((_, j) => j !== i) })}><Trash2 className="size-4" /></button>}
            </div>
          ))}
          {canEdit && <button type="button" className={SECONDARY} onClick={() => set({ ageBands: [...state.ageBands, { key: '', label: '', minAge: 0, maxAge: 0 }] })}><Plus className="size-4" /> Thêm nhóm tuổi</button>}
        </div>
      </section>

      <section className={CARD}>
        <h2 className="font-display text-lg font-bold">Nội dung hiển thị trên web</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {LINE_FIELDS.map(([k, label, placeholder]) => (
            <Field key={k} label={label} hint="Mỗi dòng một ý"><textarea rows={5} className={INPUT} disabled={!canEdit} placeholder={placeholder} value={state[k]} onChange={(e) => set({ [k]: e.target.value })} /></Field>
          ))}
        </div>
        <h3 className="text-sm font-medium">Ảnh</h3>
        <GalleryEditor images={state.gallery} onChange={(gallery) => set({ gallery })} max={20} disabled={!canEdit} captionPlaceholder="Mô tả ngắn, ví dụ: Bãi Sao, Phú Quốc" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Tiêu đề Google" hint="Để trống, hệ thống tự viết"><input {...text('seoTitle')} /></Field>
          <Field label="Mô tả Google" hint="Để trống, hệ thống tự viết"><input {...text('seoDescription')} /></Field>
        </div>
      </section>

      <section className={CARD}>
        <h2 className="font-display text-lg font-bold">Quy tắc giữ chỗ và nội bộ</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Báo sắp hết chỗ khi còn" hint="Số chỗ, khách không thấy con số"><input {...number('lowSeatThreshold')} /></Field>
          <Field label="Ngừng nhận trước ngày đi" hint="Số ngày, để kịp xuất vé"><input {...number('bookingCutoffDays')} /></Field>
          <Field label="Số chỗ còn tin được trong" hint="Giờ. Quá hạn, web hiện liên hệ xác nhận chỗ"><input {...number('seatsFreshHours')} /></Field>
          {suppliers && (
            <Field label="Nhà cung cấp" hint="Chỉ nhân viên thấy">
              <select className={INPUT} disabled={!canEdit} value={state.supplierId ?? ''} onChange={(e) => set({ supplierId: e.target.value })}>
                <option value="">Chưa chọn</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </Field>
          )}
          <Field label="Chữ nhận biết tab Excel" hint="Ví dụ HAN PQC HAN, là hành trình ghi trong tab"><input {...text('sourceMatch')} /></Field>
          <Field label="Ghi chú nội bộ"><textarea rows={2} {...text('internalNote')} /></Field>
        </div>
      </section>

      {saveBar}
      {combo && canEdit && (
        <div className="border-t border-border pt-4">
          {confirmDelete ? (
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span>Chuyển combo này vào Thùng rác? Combo mất khỏi web ngay, khôi phục được trong Thùng rác.</span>
              <button type="button" onClick={remove} disabled={pending} className="h-9 rounded-lg bg-red-700 px-3 font-semibold text-white">Xóa</button>
              <button type="button" onClick={() => setConfirmDelete(false)} className={SECONDARY}>Giữ lại</button>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmDelete(true)} className="text-sm text-red-700 hover:underline">Xóa combo</button>
          )}
        </div>
      )}
    </div>
  )
}
