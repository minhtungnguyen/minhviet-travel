'use client'

import Link from 'next/link'
import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertTriangle, Archive, ExternalLink, FileText, FolderOpen, Lock, Megaphone, Pencil, Plus, RotateCcw, X } from 'lucide-react'
import { setDocArchivedAction } from '@/app/admin/nha-cung-cap/[id]/actions'
import {
  DOC_TIMING_LABELS,
  LOCKED_DOC_KINDS,
  SUPPLIER_DOC_KINDS,
  SUPPLIER_DOC_LABELS,
  docReminders,
  docTiming,
  formatVnDate,
  isLockedKind,
  linkName,
  type DocTiming,
  type SupplierDoc,
  type SupplierDocKind,
} from '@/lib/suppliers/documents/model'
import { SUPPLIER_RELATION_LABELS, SUPPLIER_SERVICE_LABELS, type Supplier } from '@/lib/suppliers/schema'
import { cn } from '@/lib/utils'

const INPUT = 'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary'
const AREA = 'w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary'

const TIMING_TONE: Record<DocTiming, string> = {
  ARCHIVED: 'bg-muted text-muted-foreground',
  NO_TERM: 'bg-muted text-muted-foreground',
  UPCOMING: 'bg-sky-100 text-sky-800',
  ACTIVE: 'bg-emerald-100 text-emerald-800',
  EXPIRING: 'bg-amber-100 text-amber-900',
  EXPIRED: 'bg-red-100 text-red-800',
}

type Draft = {
  kind: SupplierDocKind
  title: string
  content: string
  links: { label: string; url: string }[]
  showroomItemId: string
  validFrom: string
  validTo: string
  stayFrom: string
  stayTo: string
  newBookingsOnly: boolean
  minNights: string
}

const emptyDraft = (kind: SupplierDocKind): Draft => ({
  kind,
  title: '',
  content: '',
  links: kind === 'PHOTO_LINK' ? [{ label: '', url: '' }] : [],
  showroomItemId: '',
  validFrom: '',
  validTo: '',
  stayFrom: '',
  stayTo: '',
  newBookingsOnly: false,
  minNights: '',
})

const toDraft = (d: SupplierDoc): Draft => ({
  kind: d.kind,
  title: d.title,
  content: d.content ?? '',
  links: d.links.map((l) => ({ label: l.label ?? '', url: l.url })),
  showroomItemId: d.showroomItemId ?? '',
  validFrom: d.validFrom ?? '',
  validTo: d.validTo ?? '',
  stayFrom: d.stayFrom ?? '',
  stayTo: d.stayTo ?? '',
  newBookingsOnly: d.newBookingsOnly,
  minNights: d.minNights ? String(d.minNights) : '',
})

const formatSize = (bytes?: number) => (bytes ? (bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.ceil(bytes / 1024)} KB`) : '')

export function SupplierProfile({
  supplier,
  docs,
  hotels,
  today,
  canManage,
  canReadLocked,
}: {
  supplier: Supplier
  docs: SupplierDoc[]
  hotels: { id: string; name: string }[]
  today: string
  canManage: boolean
  canReadLocked: boolean
}) {
  const router = useRouter()
  const [editing, setEditing] = useState<{ id: string | null; draft: Draft; hasFile: boolean } | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [showArchived, setShowArchived] = useState(false)
  const [pending, startTransition] = useTransition()

  const active = docs.filter((d) => d.status === 'ACTIVE')
  const archived = docs.filter((d) => d.status === 'ARCHIVED')
  const reminders = useMemo(() => docReminders(active, today), [active, today])
  const driveLinks = active.filter((d) => d.kind === 'PHOTO_LINK').flatMap((d) => d.links.map((l) => ({ ...l, doc: d.title })))
  const hotelName = (id?: string) => hotels.find((h) => h.id === id)?.name
  const kinds = SUPPLIER_DOC_KINDS.filter((k) => canReadLocked || !isLockedKind(k))

  function startNew(kind: SupplierDocKind) {
    setFile(null)
    setMessage(null)
    setEditing({ id: null, draft: emptyDraft(kind), hasFile: false })
  }

  function save() {
    if (!editing) return
    const d = editing.draft
    const payload = {
      ...d,
      links: d.links.filter((l) => l.url.trim()),
      minNights: d.minNights,
    }
    const form = new FormData()
    form.set('payload', JSON.stringify(payload))
    if (editing.id) form.set('docId', editing.id)
    if (file) form.set('file', file)
    startTransition(async () => {
      const res = await fetch(`/api/v1/suppliers/${supplier.id}/documents`, { method: 'POST', body: form })
      const body = await res.json().catch(() => null)
      if (!res.ok) {
        setMessage({ ok: false, text: body?.error?.message ?? (res.status === 413 ? 'File quá lớn.' : 'Chưa lưu được tài liệu.') })
        return
      }
      setMessage({ ok: true, text: `Đã lưu "${d.title}".` })
      setEditing(null)
      setFile(null)
      router.refresh()
    })
  }

  function archive(doc: SupplierDoc, value: boolean) {
    startTransition(async () => {
      const result = await setDocArchivedAction(supplier.id, doc.id, value)
      setMessage(result.ok ? { ok: true, text: value ? `Đã lưu trữ "${doc.title}".` : `Đã dùng lại "${doc.title}".` } : { ok: false, text: result.message })
      if (result.ok) router.refresh()
    })
  }

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => editing && setEditing({ ...editing, draft: { ...editing.draft, [key]: value } })

  const docCard = (doc: SupplierDoc) => {
    const timing = docTiming(doc, today)
    return (
      <li key={doc.id} className={cn('rounded-xl border border-border bg-background p-4', doc.status === 'ARCHIVED' && 'opacity-70')}>
        <div className="flex flex-wrap items-start gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">{doc.title}</span>
              <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', TIMING_TONE[timing])}>{DOC_TIMING_LABELS[timing]}</span>
              {doc.showroomItemId && hotelName(doc.showroomItemId) && (
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">{hotelName(doc.showroomItemId)}</span>
              )}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {[
                doc.validFrom || doc.validTo ? `Hiệu lực ${formatVnDate(doc.validFrom) || '…'} – ${formatVnDate(doc.validTo) || '…'}` : '',
                doc.stayFrom || doc.stayTo ? `Ngày ở ${formatVnDate(doc.stayFrom) || '…'} – ${formatVnDate(doc.stayTo) || '…'}` : '',
                doc.newBookingsOnly ? 'Chỉ áp dụng đặt mới' : '',
                doc.minNights ? `Ở tối thiểu ${doc.minNights} đêm` : '',
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {doc.kind === 'PROMOTION' && doc.status === 'ACTIVE' && (
              <Link
                href={`/admin/uu-dai/new?tu-khuyen-mai=${doc.id}&ncc=${supplier.id}`}
                className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs"
              >
                <Megaphone className="h-3.5 w-3.5" /> Tạo bài Ưu đãi
              </Link>
            )}
            {canManage && (
              <button
                type="button"
                onClick={() => {
                  setFile(null)
                  setEditing({ id: doc.id, draft: toDraft(doc), hasFile: Boolean(doc.file) })
                }}
                className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs"
              >
                <Pencil className="h-3.5 w-3.5" /> Sửa
              </button>
            )}
            {canManage && (
              <button type="button" disabled={pending} onClick={() => archive(doc, doc.status === 'ACTIVE')} className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs">
                {doc.status === 'ACTIVE' ? <Archive className="h-3.5 w-3.5" /> : <RotateCcw className="h-3.5 w-3.5" />}
                {doc.status === 'ACTIVE' ? 'Lưu trữ' : 'Dùng lại'}
              </button>
            )}
          </div>
        </div>
        {doc.content && <p className="mt-2 whitespace-pre-line text-sm">{doc.content}</p>}
        {(doc.links.length > 0 || doc.file) && (
          <div className="mt-3 flex flex-wrap gap-2">
            {doc.links.map((l) => (
              <a key={l.url} href={l.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 rounded-lg bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary">
                <ExternalLink className="h-3.5 w-3.5" /> {linkName(l.url, l.label)}
              </a>
            ))}
            {doc.file && (
              <a
                href={`/admin/nha-cung-cap/${supplier.id}/tai-lieu/${doc.id}/file`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium"
              >
                <FileText className="h-3.5 w-3.5" /> {doc.file.name} {doc.file.size ? `(${formatSize(doc.file.size)})` : ''}
              </a>
            )}
          </div>
        )}
      </li>
    )
  }

  const section = (title: string, kinds: readonly SupplierDocKind[], icon: React.ReactNode, note?: string) => {
    const list = active.filter((d) => kinds.includes(d.kind))
    return (
      <section className="rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center gap-2">
          {icon}
          <h2 className="font-semibold">{title}</h2>
          {canManage && (
            <div className="ml-auto flex flex-wrap gap-1.5">
              {kinds
                .filter((k) => canReadLocked || !isLockedKind(k))
                .map((k) => (
                  <button key={k} type="button" onClick={() => startNew(k)} className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs">
                    <Plus className="h-3.5 w-3.5" /> {SUPPLIER_DOC_LABELS[k]}
                  </button>
                ))}
            </div>
          )}
        </div>
        {note && <p className="mt-1 text-xs text-muted-foreground">{note}</p>}
        {list.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">Chưa có tài liệu.</p>
        ) : (
          <ul className="mt-3 space-y-3">{list.map(docCard)}</ul>
        )}
      </section>
    )
  }

  return (
    <div className="space-y-5">
      {message && <p className={cn('rounded-lg p-3 text-sm', message.ok ? 'bg-success/10 text-success' : 'bg-red-50 text-red-800')}>{message.text}</p>}

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="rounded-2xl border border-border bg-card p-5 lg:col-span-2">
          <h2 className="font-semibold">Thông tin chuẩn</h2>
          <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-muted-foreground">Tên đầy đủ (theo hợp đồng / hóa đơn)</dt>
              <dd>{supplier.fullName}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Mã số thuế</dt>
              <dd>{supplier.taxCode ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Quan hệ</dt>
              <dd>{supplier.relation ? SUPPLIER_RELATION_LABELS[supplier.relation] : '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Thương hiệu / tập đoàn</dt>
              <dd>{supplier.brandGroup ?? '—'}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-muted-foreground">Loại dịch vụ</dt>
              <dd className="mt-1 flex flex-wrap gap-1.5">
                {(supplier.serviceTypes ?? []).length === 0
                  ? '—'
                  : supplier.serviceTypes.map((t) => (
                      <span key={t} className="rounded-full bg-muted px-2 py-0.5 text-xs">
                        {SUPPLIER_SERVICE_LABELS[t]}
                      </span>
                    ))}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-muted-foreground">Đầu mối</dt>
              <dd>{[supplier.contactName, supplier.contactPhone, supplier.contactEmail].filter(Boolean).join(' · ') || '—'}</dd>
            </div>
          </dl>
          {supplier.promoRequirements && (
            <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
              <b>Yêu cầu quảng bá:</b> {supplier.promoRequirements}
            </p>
          )}
        </section>

        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="flex items-center gap-2 font-semibold">
            <FolderOpen className="h-4 w-4 text-primary" /> Ảnh của nhà cung cấp
          </h2>
          {driveLinks.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">Chưa có link Drive. {canManage ? 'Thêm ở mục "Hồ sơ chung" bên dưới.' : ''}</p>
          ) : (
            <div className="mt-3 flex flex-col gap-2">
              {driveLinks.map((l) => (
                <a key={l.url} href={l.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground">
                  <ExternalLink className="h-4 w-4" /> Mở Drive: {linkName(l.url, l.label)}
                </a>
              ))}
            </div>
          )}
          <p className="mt-3 text-xs text-muted-foreground">Hệ thống chỉ lưu link, không tự tải ảnh. Chọn ảnh rồi tải lên Thư viện ảnh khi dùng cho web.</p>
        </section>
      </div>

      {reminders.length > 0 && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-amber-900">
            <AlertTriangle className="h-4 w-4" /> Nhắc việc
          </h2>
          <ul className="mt-2 space-y-1 text-sm">
            {reminders.map((r) => (
              <li key={r.docId} className={r.tone === 'danger' ? 'text-red-800' : 'text-amber-900'}>
                • {r.text}
              </li>
            ))}
          </ul>
        </section>
      )}

      {editing && (
        <div className="space-y-4 rounded-2xl border-2 border-primary/30 bg-card p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <h2 className="font-semibold">{editing.id ? `Sửa: ${editing.draft.title}` : `Thêm ${SUPPLIER_DOC_LABELS[editing.draft.kind].toLowerCase()}`}</h2>
            {isLockedKind(editing.draft.kind) && (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-2 py-0.5 text-xs text-white">
                <Lock className="h-3 w-3" /> Ngăn khóa
              </span>
            )}
            <button type="button" onClick={() => setEditing(null)} className="ml-auto rounded-md p-1 hover:bg-muted" aria-label="Đóng">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block space-y-1 text-sm">
              <span className="font-medium">Loại</span>
              <select className={INPUT} value={editing.draft.kind} onChange={(e) => set('kind', e.target.value as SupplierDocKind)}>
                {kinds.map((k) => (
                  <option key={k} value={k}>
                    {SUPPLIER_DOC_LABELS[k]}
                    {isLockedKind(k) ? ' (khóa)' : ''}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 text-sm sm:col-span-2">
              <span className="font-medium">Tiêu đề *</span>
              <input className={INPUT} value={editing.draft.title} placeholder="vd Giá TA 2027 – Hạng phòng Deluxe" onChange={(e) => set('title', e.target.value)} />
            </label>
            {hotels.length > 0 && (
              <label className="block space-y-1 text-sm sm:col-span-3">
                <span className="font-medium">Về khách sạn / resort (tùy chọn)</span>
                <select className={INPUT} value={editing.draft.showroomItemId} onChange={(e) => set('showroomItemId', e.target.value)}>
                  <option value="">Chung cho nhà cung cấp</option>
                  {hotels.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="block space-y-1 text-sm">
              <span className="font-medium">{editing.draft.kind === 'PROMOTION' ? 'Đặt từ ngày' : 'Hiệu lực từ'}</span>
              <input type="date" className={INPUT} value={editing.draft.validFrom} onChange={(e) => set('validFrom', e.target.value)} />
            </label>
            <label className="block space-y-1 text-sm">
              <span className="font-medium">{editing.draft.kind === 'PROMOTION' ? 'Đặt đến ngày' : 'Hiệu lực đến'}</span>
              <input type="date" className={INPUT} value={editing.draft.validTo} onChange={(e) => set('validTo', e.target.value)} />
            </label>
            {editing.draft.kind === 'PROMOTION' && (
              <>
                <span className="hidden sm:block" />
                <label className="block space-y-1 text-sm">
                  <span className="font-medium">Ngày ở từ</span>
                  <input type="date" className={INPUT} value={editing.draft.stayFrom} onChange={(e) => set('stayFrom', e.target.value)} />
                </label>
                <label className="block space-y-1 text-sm">
                  <span className="font-medium">Ngày ở đến</span>
                  <input type="date" className={INPUT} value={editing.draft.stayTo} onChange={(e) => set('stayTo', e.target.value)} />
                </label>
                <label className="block space-y-1 text-sm">
                  <span className="font-medium">Ở tối thiểu (đêm)</span>
                  <input type="number" min={1} max={60} className={INPUT} value={editing.draft.minNights} onChange={(e) => set('minNights', e.target.value)} />
                </label>
                <label className="flex items-center gap-2 text-sm sm:col-span-3">
                  <input type="checkbox" checked={editing.draft.newBookingsOnly} onChange={(e) => set('newBookingsOnly', e.target.checked)} /> Chỉ áp dụng cho đặt phòng mới
                </label>
              </>
            )}
            <label className="block space-y-1 text-sm sm:col-span-3">
              <span className="font-medium">Nội dung</span>
              <textarea
                rows={4}
                className={AREA}
                value={editing.draft.content}
                placeholder={editing.draft.kind === 'SALES_POLICY' ? 'Đặt cọc, thanh toán, đoàn, hủy, hoa hồng...' : ''}
                onChange={(e) => set('content', e.target.value)}
              />
            </label>
            <div className="space-y-2 text-sm sm:col-span-3">
              <span className="font-medium">Link (Google Drive, Google Docs, web...)</span>
              {editing.draft.links.map((l, i) => (
                <div key={i} className="flex gap-2">
                  <input
                    className={cn(INPUT, 'w-44 shrink-0')}
                    placeholder="Nhãn, vd Ảnh phòng"
                    value={l.label}
                    onChange={(e) => set('links', editing.draft.links.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
                  />
                  <input
                    className={INPUT}
                    placeholder="https://drive.google.com/..."
                    value={l.url}
                    onChange={(e) => set('links', editing.draft.links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))}
                  />
                  <button type="button" onClick={() => set('links', editing.draft.links.filter((_, j) => j !== i))} className="rounded-md border border-border px-2" aria-label="Bỏ link">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
              {editing.draft.links.length < 10 && (
                <button type="button" onClick={() => set('links', [...editing.draft.links, { label: '', url: '' }])} className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs">
                  <Plus className="h-3.5 w-3.5" /> Thêm link
                </button>
              )}
            </div>
            <label className="block space-y-1 text-sm sm:col-span-3">
              <span className="font-medium">{editing.hasFile ? 'Thay file (bỏ trống = giữ file cũ)' : 'File đính kèm'}</span>
              <input type="file" accept=".pdf,.xlsx,.xls,.docx,.doc,.csv,.jpg,.jpeg,.png,.webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block text-sm" />
              <span className="text-xs text-muted-foreground">PDF, Excel, Word, CSV hoặc ảnh, tối đa 25 MB. Lưu ở kho khóa, chỉ mở bằng link tạm 5 phút.</span>
            </label>
          </div>
          <div className="flex gap-2">
            <button type="button" disabled={pending} onClick={save} className="h-10 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">
              {pending ? 'Đang lưu...' : 'Lưu tài liệu'}
            </button>
            <button type="button" onClick={() => setEditing(null)} className="h-10 rounded-lg border border-border px-4 text-sm">
              Hủy
            </button>
          </div>
        </div>
      )}

      {canReadLocked ? (
        section('Ngăn khóa: giá TA, chính sách bán hàng, hợp đồng', LOCKED_DOC_KINDS, <Lock className="h-4 w-4 text-slate-700" />, 'Chỉ người được giao quyền xem giá thấy mục này. Mỗi lần mở file đều được ghi nhật ký.')
      ) : (
        <section className="flex items-center gap-2 rounded-2xl border border-dashed border-border bg-card p-5 text-sm text-muted-foreground">
          <Lock className="h-4 w-4" /> Giá TA, chính sách bán hàng và hợp đồng nằm trong ngăn khóa. Bạn chưa được giao quyền mở ngăn này.
        </section>
      )}
      {section('Hồ sơ chung: ảnh Drive, khuyến mại, tài liệu giới thiệu', ['PHOTO_LINK', 'PROMOTION', 'BROCHURE', 'OTHER'], <FolderOpen className="h-4 w-4 text-primary" />)}

      {archived.length > 0 && (
        <section>
          <button type="button" onClick={() => setShowArchived(!showArchived)} className="text-sm text-muted-foreground underline">
            {showArchived ? 'Ẩn' : 'Xem'} tài liệu đã lưu trữ ({archived.length})
          </button>
          {showArchived && <ul className="mt-3 space-y-3">{archived.map(docCard)}</ul>}
        </section>
      )}
    </div>
  )
}
