'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Archive, Lock, Mail, MessageCircle, Pencil, Phone, Plus, RotateCcw } from 'lucide-react'
import { saveContactAction, saveTermsAction, setContactArchivedAction } from '@/app/admin/nha-cung-cap/[id]/actions'
import { GroupTags } from '@/components/admin/suppliers/group-tags'
import { CONTACT_ROLES, confirmLine, depositLine, zaloHref, type SupplierContact, type SupplierTerms } from '@/lib/suppliers/contacts-terms'
import { telHref } from '@/lib/suppliers/directory'
import { formatVnDate } from '@/lib/suppliers/documents/model'
import { categoryName, type SupplierCategory } from '@/lib/suppliers/groups'
import { SUPPLIER_RELATION_LABELS, type Supplier } from '@/lib/suppliers/schema'
import { cn } from '@/lib/utils'

const INPUT = 'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary'
const AREA = 'w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary'
const CARD = 'rounded-2xl border border-border bg-card p-4 sm:p-5'
const SMALL = 'inline-flex min-h-8 items-center gap-1 rounded-md border border-border px-2 text-xs hover:border-primary disabled:opacity-60'

type ContactDraft = { id: string | null; name: string; roleTitle: string; serviceTypes: string[]; phone: string; zalo: string; email: string; note: string; isPrimary: boolean; wasPrimary: boolean }
type TermsDraft = Record<Exclude<keyof SupplierTerms, 'categoryKey'>, string> & { categoryKey: string }

const contactDraft = (c?: SupplierContact): ContactDraft => ({
  id: c?.id ?? null, name: c?.name ?? '', roleTitle: c?.roleTitle ?? '', serviceTypes: c?.serviceTypes ?? [], phone: c?.phone ?? '', zalo: c?.zalo ?? '',
  email: c?.email ?? '', note: c?.note ?? '', isPrimary: c?.isPrimary ?? false, wasPrimary: c?.isPrimary ?? false,
})
const termsDraft = (categoryKey: string, t?: SupplierTerms): TermsDraft => ({
  categoryKey, depositPercent: t?.depositPercent?.toString() ?? '', balanceDaysBefore: t?.balanceDaysBefore?.toString() ?? '', depositNote: t?.depositNote ?? '',
  cancellation: t?.cancellation ?? '', confirmHours: t?.confirmHours?.toString() ?? '', bookingChannel: t?.bookingChannel ?? '', note: t?.note ?? '', checkedOn: t?.checkedOn ?? '',
})

function Field({ label, hint, wide, children }: { label: string; hint?: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <label className={cn('block space-y-1 text-sm', wide && 'sm:col-span-2 lg:col-span-3')}>
      <span className="font-medium">{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
    </label>
  )
}

const Missing = () => <span className="font-semibold text-amber-700">Chưa có</span>

/** Thông tin chuẩn, các đầu mối và điều kiện theo từng mảng (migration 0065). */
export function SupplierWorkInfo({
  supplier,
  contacts,
  terms,
  categories,
  today,
  ready,
  canManage,
  canReadTerms,
  canEditTerms,
}: {
  supplier: Supplier
  contacts: SupplierContact[]
  terms: SupplierTerms[]
  categories: SupplierCategory[]
  today: string
  /** false until SQL 0065: only the old single contact is shown. */
  ready: boolean
  canManage: boolean
  canReadTerms: boolean
  canEditTerms: boolean
}) {
  const router = useRouter()
  const [contact, setContact] = useState<ContactDraft | null>(null)
  const [term, setTerm] = useState<TermsDraft | null>(null)
  const [showArchived, setShowArchived] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [pending, startTransition] = useTransition()

  function run(work: () => Promise<{ ok: true } | { ok: false; message: string }>, done: string, close: () => void) {
    startTransition(async () => {
      const result = await work()
      setMessage(result.ok ? { ok: true, text: done } : { ok: false, text: result.message })
      if (!result.ok) return
      close()
      router.refresh()
    })
  }

  const inUse = contacts.filter((c) => !c.archived)
  const archived = contacts.filter((c) => c.archived)
  const buttons = (onCancel: () => void) => (
    <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
      <button type="submit" disabled={pending} className="h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">
        {pending ? 'Đang lưu...' : 'Lưu'}
      </button>
      <button type="button" onClick={onCancel} className="h-10 rounded-lg border border-border px-4 text-sm">
        Hủy
      </button>
    </div>
  )
  // Shown next to the form it is about, so it is seen on a phone too.
  const notice = message && <p role="status" className={cn('rounded-lg p-3 text-sm', message.ok ? 'bg-success/10 text-success' : 'bg-red-50 text-red-800')}>{message.text}</p>

  const facts: [string, React.ReactNode][] = [
    ['Tên pháp nhân', supplier.fullName],
    ['Mã số thuế', supplier.taxCode],
    ...(ready
      ? ([
          ['Địa chỉ', supplier.address],
          ['Tỉnh thành', supplier.provinceName],
          ['Khu vực phục vụ', supplier.areaNames?.join(', ')],
        ] as [string, React.ReactNode][])
      : []),
    ['Quan hệ', supplier.relation && SUPPLIER_RELATION_LABELS[supplier.relation]],
    ['Thương hiệu / tập đoàn', supplier.brandGroup],
    ['Giám đốc', supplier.directorName],
    ['Điện thoại công ty', supplier.phone],
    ['Email', supplier.email],
    ['Website', supplier.website],
  ]

  return (
    <div className="space-y-5">
      {!contact && !term && notice}
      <div className="grid items-start gap-5 lg:grid-cols-5">
        <section className={cn(CARD, 'lg:col-span-3')}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">Đầu mối liên hệ</h2>
            {ready && canManage && !contact && (
              <button type="button" onClick={() => { setMessage(null); setTerm(null); setContact(contactDraft()) }} className={cn(SMALL, 'font-semibold')}>
                <Plus className="size-3.5" aria-hidden /> Thêm đầu mối
              </button>
            )}
          </div>

          {contact && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                run(() => saveContactAction(supplier.id, contact.id, contact), 'Đã lưu đầu mối.', () => setContact(null))
              }}
              className="mt-3 grid gap-3 rounded-xl border-2 border-primary/30 p-3 sm:grid-cols-2"
            >
              <Field label="Tên">
                <input className={INPUT} maxLength={120} value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} />
              </Field>
              <Field label="Vai trò">
                <input className={INPUT} list="contact-roles" maxLength={80} placeholder="Chọn hoặc gõ, vd Đặt chỗ" value={contact.roleTitle} onChange={(e) => setContact({ ...contact, roleTitle: e.target.value })} />
                <datalist id="contact-roles">
                  {CONTACT_ROLES.map((r) => (
                    <option key={r} value={r} />
                  ))}
                </datalist>
              </Field>
              <Field label="Số điện thoại">
                <input className={INPUT} type="tel" maxLength={40} value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} />
              </Field>
              <Field label="Zalo" hint="Bỏ trống nếu trùng số điện thoại. Dán được link nhóm Zalo.">
                <input className={INPUT} maxLength={200} value={contact.zalo} onChange={(e) => setContact({ ...contact, zalo: e.target.value })} />
              </Field>
              <Field label="Email">
                <input className={INPUT} type="email" maxLength={200} value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} />
              </Field>
              <Field label="Ghi chú">
                <input className={INPUT} maxLength={500} placeholder="vd chỉ nghe máy giờ hành chính" value={contact.note} onChange={(e) => setContact({ ...contact, note: e.target.value })} />
              </Field>
              {supplier.serviceTypes.length > 1 && (
                <fieldset className="text-sm sm:col-span-2">
                  <legend className="font-medium">Phụ trách mảng nào (không chọn = mọi mảng)</legend>
                  <div className="flex flex-wrap gap-x-4">
                    {[...new Set([...supplier.serviceTypes, ...contact.serviceTypes])].map((key) => (
                      <label key={key} className="inline-flex min-h-8 items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={contact.serviceTypes.includes(key)}
                          onChange={(e) => setContact({ ...contact, serviceTypes: e.target.checked ? [...contact.serviceTypes, key] : contact.serviceTypes.filter((k) => k !== key) })}
                        />
                        {categoryName(categories, key)}
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
              <label className="inline-flex min-h-8 items-center gap-1.5 text-sm sm:col-span-2">
                <input type="checkbox" checked={contact.isPrimary} disabled={contact.wasPrimary} onChange={(e) => setContact({ ...contact, isPrimary: e.target.checked })} />
                Đầu mối chính (hiện ở danh sách nhà cung cấp)
              </label>
              {notice && <div className="sm:col-span-2">{notice}</div>}
              {buttons(() => { setContact(null); setMessage(null) })}
            </form>
          )}

          {!ready ? (
            <p className="mt-3 text-sm">{[supplier.contactName, supplier.contactPhone, supplier.contactEmail].filter(Boolean).join(' · ') || 'Chưa có đầu mối.'}</p>
          ) : inUse.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">Chưa có đầu mối nào.</p>
          ) : (
            <ul className="mt-2 divide-y divide-border">
              {inUse.map((c) => {
                const tel = c.phone ? telHref(c.phone) : null
                const zalo = zaloHref(c)
                return (
                  <li key={c.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 py-3 text-sm">
                    <div className="min-w-44 flex-1 space-y-1">
                      <p className="font-semibold">
                        {c.name ?? 'Chưa có tên'}
                        {c.isPrimary && <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">Đầu mối chính</span>}
                      </p>
                      {c.roleTitle && <p className="text-xs text-muted-foreground">{c.roleTitle}</p>}
                      {c.serviceTypes.length > 0 ? <GroupTags keys={c.serviceTypes} categories={categories} /> : <p className="text-xs text-muted-foreground">Mọi mảng</p>}
                      {c.note && <p className="text-xs text-muted-foreground">{c.note}</p>}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {c.phone && (tel ? (
                        <a href={tel} className={cn(SMALL, 'font-medium text-primary')}><Phone className="size-3.5" aria-hidden /> {c.phone}</a>
                      ) : <span>{c.phone}</span>)}
                      {zalo ? (
                        <a href={zalo} target="_blank" rel="noreferrer noopener" className={SMALL}><MessageCircle className="size-3.5" aria-hidden /> Zalo</a>
                      ) : c.zalo && <span className="text-xs">Zalo: {c.zalo}</span>}
                      {c.email && <a href={`mailto:${c.email}`} className={SMALL} title={c.email}><Mail className="size-3.5" aria-hidden /> <span className="max-sm:sr-only">Email</span></a>}
                      {canManage && (
                        <>
                          <button type="button" aria-label={`Sửa ${c.name ?? 'đầu mối'}`} onClick={() => { setMessage(null); setTerm(null); setContact(contactDraft(c)) }} className={SMALL}>
                            <Pencil className="size-3.5" aria-hidden />
                          </button>
                          <button
                            type="button"
                            aria-label={`Ngừng dùng ${c.name ?? 'đầu mối'}`}
                            title="Ngừng dùng"
                            disabled={pending}
                            onClick={() => run(() => setContactArchivedAction(supplier.id, c.id, true), `Đã ngừng dùng ${c.name ?? 'đầu mối'}. Xem lại ở "Đầu mối cũ".`, () => setContact(null))}
                            className={SMALL}
                          >
                            <Archive className="size-3.5" aria-hidden />
                          </button>
                        </>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
          {archived.length > 0 && (
            <div className="mt-2 text-sm text-muted-foreground">
              <button type="button" onClick={() => setShowArchived(!showArchived)} className="underline">
                {showArchived ? 'Ẩn' : 'Xem'} đầu mối cũ ({archived.length})
              </button>
              {showArchived && (
                <ul className="mt-2 space-y-1">
                  {archived.map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-2">
                      {[c.name, c.roleTitle, c.phone].filter(Boolean).join(' · ')}
                      {canManage && (
                        <button type="button" disabled={pending} onClick={() => run(() => setContactArchivedAction(supplier.id, c.id, false), 'Đã dùng lại đầu mối.', () => {})} className={SMALL}>
                          <RotateCcw className="size-3.5" aria-hidden /> Dùng lại
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>

        <section className={cn(CARD, 'lg:col-span-2')}>
          <h2 className="font-semibold">Thông tin chuẩn</h2>
          <dl className="mt-3 space-y-2 text-sm">
            {facts.map(([label, value]) => (
              <div key={label} className="grid grid-cols-[9rem_1fr] gap-2">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="min-w-0 break-words">{value || '—'}</dd>
              </div>
            ))}
          </dl>
          {supplier.promoRequirements && (
            <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
              <b>Yêu cầu quảng bá:</b> {supplier.promoRequirements}
            </p>
          )}
          {supplier.note && <p className="mt-3 whitespace-pre-line text-sm"><b>Ghi chú:</b> {supplier.note}</p>}
        </section>
      </div>

      {ready && !canReadTerms && (
        <section className="flex items-center gap-2 rounded-2xl border border-dashed border-border bg-card p-5 text-sm text-muted-foreground">
          <Lock className="size-4 shrink-0" aria-hidden /> Điều kiện cọc, hoàn hủy chỉ mở cho điều hành, sản phẩm, booking, kế toán và quản lý.
        </section>
      )}
      {ready && canReadTerms && (
        <section className={CARD}>
          <h2 className="font-semibold">Điều kiện làm việc theo từng mảng</h2>
          <p className="mt-1 text-xs text-muted-foreground">Tour hoặc ngày đi có điều kiện riêng thì theo điều kiện riêng.</p>
          {supplier.serviceTypes.length === 0 && <p className="mt-3 text-sm text-muted-foreground">Chọn nhóm cho nhà cung cấp trước, rồi nhập điều kiện từng mảng.</p>}
          <div className="mt-1 divide-y divide-border">
            {supplier.serviceTypes.map((key) => {
              const t = terms.find((x) => x.categoryKey === key)
              if (term?.categoryKey === key) {
                const box = (field: keyof TermsDraft) => ({ value: term[field], onChange: (e: { target: { value: string } }) => setTerm({ ...term, [field]: e.target.value }) })
                return (
                  <form
                    key={key}
                    onSubmit={(e) => {
                      e.preventDefault()
                      run(() => saveTermsAction(supplier.id, term), `Đã lưu điều kiện ${categoryName(categories, key)}.`, () => setTerm(null))
                    }}
                    className="my-3 grid gap-3 rounded-xl border-2 border-primary/30 p-3 sm:grid-cols-2 lg:grid-cols-3"
                  >
                    <div className="sm:col-span-2 lg:col-span-3"><GroupTags keys={[key]} categories={categories} /></div>
                    <Field label="Đặt cọc (%)" hint="Không cần cọc thì ghi 0"><input className={INPUT} type="number" min={0} max={100} {...box('depositPercent')} /></Field>
                    <Field label="Trả đủ trước ngày đi (ngày)"><input className={INPUT} type="number" min={0} max={365} {...box('balanceDaysBefore')} /></Field>
                    <Field label="Xác nhận chỗ trong (giờ)" hint="Xác nhận ngay thì ghi 0"><input className={INPUT} type="number" min={0} max={720} {...box('confirmHours')} /></Field>
                    <Field label="Ghi chú tiền cọc" wide><input className={INPUT} maxLength={1000} placeholder="vd dịp Tết cọc 100%" {...box('depositNote')} /></Field>
                    <Field label="Hoàn, hủy" wide><textarea rows={3} className={AREA} maxLength={3000} placeholder={'Mỗi mốc một dòng, vd\nTrước 30 ngày: mất cọc'} {...box('cancellation')} /></Field>
                    <Field label="Đặt qua"><input className={INPUT} maxLength={300} placeholder="vd Zalo nhóm, email" {...box('bookingChannel')} /></Field>
                    <Field label="Ngày hỏi lại gần nhất"><input className={INPUT} type="date" max={today} {...box('checkedOn')} /></Field>
                    <Field label="Ghi chú khác" wide><textarea rows={2} className={AREA} maxLength={2000} {...box('note')} /></Field>
                    {notice && <div className="sm:col-span-2 lg:col-span-3">{notice}</div>}
                    {buttons(() => { setTerm(null); setMessage(null) })}
                  </form>
                )
              }
              return (
                <div key={key} className="grid gap-x-4 gap-y-3 py-3 text-sm sm:grid-cols-2 lg:grid-cols-[10rem_1.2fr_1.5fr_8rem_1fr_auto]">
                  <div className="space-y-1">
                    <GroupTags keys={[key]} categories={categories} />
                    <p className="text-xs text-muted-foreground">{t?.checkedOn ? `Hỏi lại ${formatVnDate(t.checkedOn)}` : 'Chưa kiểm tra'}</p>
                  </div>
                  <Cell label="Đặt cọc">
                    {t && (depositLine(t) || t.depositNote) ? (
                      <>
                        {depositLine(t)}
                        {t.depositNote && <span className="block text-xs text-muted-foreground">{t.depositNote}</span>}
                      </>
                    ) : <Missing />}
                  </Cell>
                  <Cell label="Hoàn, hủy">{t?.cancellation ? <span className="whitespace-pre-line">{t.cancellation}</span> : <Missing />}</Cell>
                  <Cell label="Xác nhận chỗ">{confirmLine(t?.confirmHours) || <Missing />}</Cell>
                  <Cell label="Đặt qua">
                    {t?.bookingChannel ?? <Missing />}
                    {t?.note && <span className="block whitespace-pre-line text-xs text-muted-foreground">{t.note}</span>}
                  </Cell>
                  {canEditTerms && (
                    <div>
                      <button type="button" aria-label={`Sửa điều kiện ${categoryName(categories, key)}`} onClick={() => { setMessage(null); setContact(null); setTerm(termsDraft(key, t)) }} className={SMALL}>
                        <Pencil className="size-3.5" aria-hidden /> Sửa
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}

function Cell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="break-words">{children}</div>
    </div>
  )
}
