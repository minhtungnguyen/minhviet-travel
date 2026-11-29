'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AlertCircle, ArrowDown, ArrowUp, ExternalLink, Plus } from 'lucide-react'
import { MVButton } from '@/components/mv/mv-button'
import {
  importDefaultVisaCatalogAction,
  moveVisaCatalogEntryAction,
  saveVisaCatalogEntryAction,
  setVisaCatalogStatusAction,
  type VisaCatalogActionResult,
} from '@/app/admin/cms/visa/actions'
import {
  servicesToText,
  textToServices,
  type VisaCatalogKind,
  type VisaCatalogRow,
  type VisaCatalogStatus,
} from '@/lib/visa/visa-catalog-schema'
import type { VisaCatalogRegion } from '@/lib/visa/visa-catalog'

type Region = { id: VisaCatalogRegion; label: string }

type Draft = {
  name: string
  slug: string
  region: string
  processing: string
  applyNote: string
  summary: string
  servicesText: string
  imageSrc: string
  imageAlt: string
  isEvisa: boolean
}

const EMPTY_DRAFT: Draft = {
  name: '',
  slug: '',
  region: '',
  processing: '',
  applyNote: '',
  summary: '',
  servicesText: '',
  imageSrc: '',
  imageAlt: '',
  isEvisa: false,
}

const inputClass = 'w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm outline-none focus:border-primary'
const labelClass = 'block space-y-1.5 text-sm font-medium text-foreground'
const hintClass = 'block text-xs font-normal text-muted-foreground'
const linkButton = 'text-xs font-semibold text-primary hover:underline disabled:opacity-50'

function rowToDraft(row: VisaCatalogRow): Draft {
  return {
    name: row.name,
    slug: row.slug,
    region: row.region ?? '',
    processing: row.processing ?? '',
    applyNote: row.apply_note ?? '',
    summary: row.summary ?? '',
    servicesText: servicesToText(row.services),
    imageSrc: row.image_src ?? '',
    imageAlt: row.image_alt ?? '',
    isEvisa: row.is_evisa,
  }
}

function StatusBadge({ status }: { status: VisaCatalogStatus }) {
  return (
    <span
      className={
        status === 'ACTIVE'
          ? 'rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary'
          : 'rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground'
      }
    >
      {status === 'ACTIVE' ? 'Đang hiện' : 'Đang ẩn'}
    </span>
  )
}

/**
 * Admin → Danh mục visa: edit the countries and the services for
 * foreigners shown on /visa. Writes go through app/admin/cms/visa/actions.ts,
 * which validates with Zod and refuses anything that looks like a price.
 */
export function VisaCatalogPanel({ rows, regions, canWrite }: { rows: VisaCatalogRow[]; regions: Region[]; canWrite: boolean }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT)

  const regionLabel = (id: string | null) => regions.find((r) => r.id === id)?.label ?? 'Chưa chọn'

  function act(fn: () => Promise<VisaCatalogActionResult>, onDone?: () => void) {
    setError(null)
    startTransition(async () => {
      const result = await fn()
      if (!result.ok) {
        setError(result.message)
        return
      }
      onDone?.()
      router.refresh()
    })
  }

  function startEdit(key: string, next: Draft) {
    setError(null)
    setEditing(key)
    setDraft(next)
  }

  function save(kind: VisaCatalogKind, id: string | null, status: VisaCatalogStatus) {
    act(
      () =>
        saveVisaCatalogEntryAction(id, {
          kind,
          name: draft.name,
          slug: draft.slug,
          region: kind === 'COUNTRY' && draft.region ? (draft.region as VisaCatalogRegion) : null,
          processing: draft.processing,
          applyNote: draft.applyNote,
          summary: draft.summary,
          services: textToServices(draft.servicesText),
          imageSrc: draft.imageSrc,
          imageAlt: draft.imageAlt,
          isEvisa: draft.isEvisa,
          status,
        }),
      () => setEditing(null),
    )
  }

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }))

  // Plain render functions, not nested components: a nested component would remount on every keystroke and drop focus.
  function renderEntryForm(kind: VisaCatalogKind, id: string | null, status: VisaCatalogStatus) {
    return (
      <form
        className="grid gap-4 rounded-lg border border-primary/30 bg-background p-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault()
          save(kind, id, status)
        }}
      >
        <label className={labelClass}>
          {kind === 'COUNTRY' ? 'Tên nước' : 'Tên dịch vụ'}
          <input className={inputClass} value={draft.name} onChange={(e) => set('name', e.target.value)} required />
        </label>
        {kind === 'COUNTRY' ? (
          <label className={labelClass}>
            Khu vực
            <select className={inputClass} value={draft.region} onChange={(e) => set('region', e.target.value)} required>
              <option value="">Chọn khu vực</option>
              {regions.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <label className={labelClass}>
            Mô tả ngắn
            <input className={inputClass} value={draft.summary} onChange={(e) => set('summary', e.target.value)} required />
          </label>
        )}

        {kind === 'COUNTRY' && (
          <>
            <label className={`${labelClass} sm:col-span-2`}>
              Các loại visa
              <span className={hintClass}>Mỗi dòng một loại. Ghi thời hạn lưu trú sau dấu |, ví dụ: Visa du lịch 1 lần | Lưu trú tối đa 15 ngày</span>
              <textarea
                className={`${inputClass} min-h-28 font-mono`}
                value={draft.servicesText}
                onChange={(e) => set('servicesText', e.target.value)}
                required
              />
            </label>
            <label className={labelClass}>
              Thời gian xét dự kiến
              <input className={inputClass} value={draft.processing} onChange={(e) => set('processing', e.target.value)} placeholder="Khoảng 10 ngày làm việc" />
            </label>
            <label className={labelClass}>
              Nơi nộp, lưu ý
              <input className={inputClass} value={draft.applyNote} onChange={(e) => set('applyNote', e.target.value)} placeholder="Lăn tay trực tiếp tại..." />
            </label>
            <label className={labelClass}>
              Ảnh
              <span className={hintClass}>Đường dẫn /images/... hoặc link https từ thư viện Media. Để trống sẽ dùng thẻ màu.</span>
              <input className={inputClass} value={draft.imageSrc} onChange={(e) => set('imageSrc', e.target.value)} />
            </label>
            <label className={labelClass}>
              Mô tả ảnh
              <span className={hintClass}>Một câu tả ảnh, giúp Google và người khiếm thị.</span>
              <input className={inputClass} value={draft.imageAlt} onChange={(e) => set('imageAlt', e.target.value)} />
            </label>
            <label className="flex items-center gap-2 text-sm font-medium text-foreground">
              <input type="checkbox" checked={draft.isEvisa} onChange={(e) => set('isEvisa', e.target.checked)} />
              Có e-visa (hiện nhãn E-visa)
            </label>
          </>
        )}
        <label className={labelClass}>
          Mã (không bắt buộc)
          <span className={hintClass}>Để trống sẽ tự tạo từ tên.</span>
          <input className={inputClass} value={draft.slug} onChange={(e) => set('slug', e.target.value)} />
        </label>

        <div className="flex gap-2 sm:col-span-2">
          <MVButton size="sm" type="submit" loading={isPending}>
            Lưu
          </MVButton>
          <MVButton size="sm" type="button" variant="ghost" onClick={() => setEditing(null)}>
            Hủy
          </MVButton>
        </div>
      </form>
    )
  }

  function renderSection(kind: VisaCatalogKind, title: string, items: VisaCatalogRow[]) {
    return (
      <section className="space-y-3 rounded-xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-base font-semibold text-foreground">
            {title} ({items.length})
          </h2>
          {canWrite && editing !== `new:${kind}` && (
            <MVButton size="sm" variant="secondary" onClick={() => startEdit(`new:${kind}`, EMPTY_DRAFT)}>
              <Plus /> Thêm
            </MVButton>
          )}
        </div>
        {editing === `new:${kind}` && renderEntryForm(kind, null, 'ACTIVE')}
        <ul className="divide-y divide-border">
          {items.map((row, index) => (
            <li key={row.id} className="space-y-3 py-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-foreground">
                    {row.name}
                    {row.is_evisa && <span className="ml-2 text-xs font-semibold text-primary">E-visa</span>}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {kind === 'COUNTRY' ? `${regionLabel(row.region)} · ${row.services.length} loại visa${row.image_src ? '' : ' · chưa có ảnh'}` : row.summary}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <StatusBadge status={row.status} />
                  {canWrite && (
                    <>
                      <button type="button" className={linkButton} disabled={isPending} onClick={() => startEdit(row.id, rowToDraft(row))}>
                        Sửa
                      </button>
                      <button
                        type="button"
                        className={linkButton}
                        disabled={isPending}
                        onClick={() => act(() => setVisaCatalogStatusAction(row.id, row.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'))}
                      >
                        {row.status === 'ACTIVE' ? 'Ẩn' : 'Hiện'}
                      </button>
                      <button
                        type="button"
                        className={linkButton}
                        disabled={isPending}
                        onClick={() => act(() => setVisaCatalogStatusAction(row.id, 'ARCHIVED'))}
                      >
                        Xóa khỏi danh mục
                      </button>
                      <button
                        type="button"
                        aria-label="Lên trên"
                        className={linkButton}
                        disabled={isPending || index === 0}
                        onClick={() => act(() => moveVisaCatalogEntryAction(row.id, -1))}
                      >
                        <ArrowUp className="size-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Xuống dưới"
                        className={linkButton}
                        disabled={isPending || index === items.length - 1}
                        onClick={() => act(() => moveVisaCatalogEntryAction(row.id, 1))}
                      >
                        <ArrowDown className="size-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
              {editing === row.id && renderEntryForm(kind, row.id, row.status)}
            </li>
          ))}
        </ul>
      </section>
    )
  }

  const countries = rows.filter((r) => r.kind === 'COUNTRY')
  const services = rows.filter((r) => r.kind === 'FOREIGNER_SERVICE')

  return (
    <div className="space-y-6">
      {error && (
        <p className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3.5 py-3 text-sm leading-relaxed text-destructive">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
        <p className="text-sm text-muted-foreground">
          {countries.length} nước, {services.length} dịch vụ cho người nước ngoài trong CMS. 9 nước đầu tiên hiện ngay, các nước còn lại nằm sau nút &quot;Xem thêm&quot;.
        </p>
        <a href="/visa#tat-ca-visa" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
          Xem trang <ExternalLink className="size-4" />
        </a>
      </div>

      {rows.length === 0 && (
        <div className="space-y-3 rounded-xl border border-dashed border-border bg-card p-6">
          <h2 className="font-display text-base font-semibold text-foreground">Chưa có danh mục visa trong CMS</h2>
          <p className="text-sm text-muted-foreground">
            Website đang hiển thị danh mục mặc định trong mã (32 nước, 4 dịch vụ cho người nước ngoài). Bấm nút dưới để chép toàn bộ vào CMS,
            sau đó sửa từng mục tại đây.
          </p>
          {canWrite && (
            <MVButton size="sm" loading={isPending} onClick={() => act(() => importDefaultVisaCatalogAction())}>
              Nạp danh mục hiện có vào CMS
            </MVButton>
          )}
        </div>
      )}

      {renderSection('COUNTRY', 'Các nước', countries)}
      {renderSection('FOREIGNER_SERVICE', 'Dịch vụ cho người nước ngoài tại Việt Nam', services)}
    </div>
  )
}
