'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import type { PhotoSize } from '@/lib/media/compress-image'
import { optimizedSrc } from '@/lib/media/optimized-image'
import { AlertCircle, Check, CheckCircle2, ImageIcon, Loader2, Search, Upload, X } from 'lucide-react'
import { MAX_IMAGE_UPLOAD_MB, UPLOAD_CONCURRENCY, findIdenticalImage, preparePhoto, runWithLimit, uploadFileToLibrary, type UploadedMedia } from '@/components/admin/content-editor/media-upload'
import { listMediaImagesAction, type MediaImageOption } from '@/app/admin/noi-dung/media-actions'
import { cn } from '@/lib/utils'

/**
 * The shared "Chọn ảnh" field: pick from the Media Library, upload a new
 * file (it lands in the Library too), or paste a path, then write the alt
 * text. Used by the page editor for every `{ src, alt }` field, and meant
 * to be reused by any other Admin form that needs an image.
 */

/** Admin labels for extra keys stored next to src/alt. */
const EXTRA_KEY_LABELS: Record<string, string> = {
  label: 'Nhãn trên ảnh',
  place: 'Địa danh (vd "Cát Bà – Lan Hạ", "Ninh Bình"; ảnh không rõ nơi nào ghi "Chung")',
  credit: 'Nguồn ảnh (tác giả · giấy phép), hiện nhỏ trên ảnh; để trống nếu ảnh của Minh Việt',
}

export type ImageValue = { src: string; alt: string; width?: number; height?: number } & Record<string, unknown>

/**
 * Uploads a photo to the Media Library unless the very same file is already
 * there, as chosen (older uploads) or in its light version; then the existing
 * photo is used (`reused`). The check is only a help: if it fails for any
 * reason the photo is uploaded as usual.
 */
export async function uploadImageOnce(file: File, photoSize?: PhotoSize): Promise<UploadedMedia & { reused: boolean }> {
  const light = await preparePhoto(file, photoSize)
  for (const version of light === file ? [file] : [file, light]) {
    const candidates = await listMediaImagesAction(undefined, 0, version.size).then(
      (page) => page.items.slice(0, 3),
      () => [],
    )
    const existing = await findIdenticalImage(version, candidates)
    if (existing) return { ...existing, reused: true }
  }
  return { ...(await uploadFileToLibrary(light, { prepared: true })), reused: false }
}

/** Photos are stored light (1600 px); a page header or banner needs more to stay sharp on big screens. */
export function LargePhotoOption({ checked, onChange, disabled }: { checked: boolean; onChange: (large: boolean) => void; disabled?: boolean }) {
  return (
    <label className="mt-1 flex items-center gap-2 text-foreground">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>Ảnh đầu trang hoặc banner lớn: giữ rộng đến 2560px. Ảnh khác tự nén còn 1600px, khoảng 300KB.</span>
    </label>
  )
}

type UploadRow = { key: string; name: string; state: 'waiting' | 'uploading' | 'done' | 'error'; message?: string }

/**
 * Media Library dialog. Pick one image (`onPick`) or, when `onPickMany` is
 * given, tick several and insert them together. "Tải ảnh lên" and drag &
 * drop take many files at once: they upload in parallel (UPLOAD_CONCURRENCY
 * at a time), each with its own status, and a failed file never blocks the
 * others. Uploaded images land in the Library and are pre-selected.
 */
export function LibraryDialog({
  onPick,
  onPickMany,
  onClose,
}: {
  onPick: (option: MediaImageOption) => void
  onPickMany?: (options: MediaImageOption[]) => void
  onClose: () => void
}) {
  const multi = Boolean(onPickMany)
  const [items, setItems] = useState<MediaImageOption[] | null>(null)
  const [total, setTotal] = useState(0)
  const [query, setQuery] = useState<string | undefined>(undefined)
  const [loadingMore, setLoadingMore] = useState(false)
  const [selected, setSelected] = useState<MediaImageOption[]>([])
  const [search, setSearch] = useState('')
  const [uploads, setUploads] = useState<UploadRow[]>([])
  const [dragging, setDragging] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [large, setLarge] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const uploading = uploads.some((u) => u.state === 'waiting' || u.state === 'uploading')

  const load = (term?: string) =>
    startTransition(async () => {
      const page = await listMediaImagesAction(term)
      setQuery(term)
      setItems(page.items)
      setTotal(page.total)
    })

  // Next page of the same search; skips images already in the list (a fresh
  // upload shifts the offsets by one).
  async function loadMore() {
    if (!items) return
    setLoadingMore(true)
    try {
      const page = await listMediaImagesAction(query, items.length)
      setItems((prev) => {
        const seen = new Set((prev ?? []).map((p) => p.id))
        return [...(prev ?? []), ...page.items.filter((p) => !seen.has(p.id))]
      })
      setTotal(page.total)
    } finally {
      setLoadingMore(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const toggle = (item: MediaImageOption) =>
    setSelected((prev) => (prev.some((p) => p.id === item.id) ? prev.filter((p) => p.id !== item.id) : [...prev, item]))

  async function handleFiles(list: FileList | File[] | null | undefined) {
    const files = Array.from(list ?? []).filter((f) => f.size > 0)
    if (!files.length) return
    const batch = files.map((f, i) => ({ key: `${Date.now()}-${i}-${f.name}`, name: f.name, state: 'waiting' as const }))
    setUploads((prev) => [...prev.filter((u) => u.state !== 'done'), ...batch])
    const update = (key: string, patch: Partial<UploadRow>) => setUploads((prev) => prev.map((u) => (u.key === key ? { ...u, ...patch } : u)))
    const added: (MediaImageOption | undefined)[] = files.map(() => undefined)
    await runWithLimit(files, UPLOAD_CONCURRENCY, async (file, i) => {
      const key = batch[i].key
      update(key, { state: 'uploading' })
      try {
        const { reused, ...option } = await uploadImageOnce(file, large ? 'large' : 'normal')
        added[i] = option
        setItems((prev) => [option, ...(prev ?? []).filter((p) => p.id !== option.id)])
        if (!reused) setTotal((t) => t + 1)
        if (multi) setSelected((prev) => (prev.some((p) => p.id === option.id) ? prev : [...prev, option]))
        update(key, { state: 'done', message: reused ? 'Đã có trong Thư viện, dùng lại' : undefined })
      } catch (e) {
        update(key, { state: 'error', message: e instanceof Error ? e.message : 'Lỗi không rõ' })
      }
    })
    if (fileRef.current) fileRef.current.value = ''
    // Single-image fields: one uploaded file is the answer.
    if (!multi && files.length === 1 && added[0]) onPick(added[0])
    // Small files finish first: put the batch back in the order it was chosen.
    if (multi) {
      const order = new Map(added.map((option, i) => [option?.id, i]))
      setSelected((prev) => [...prev.filter((p) => !order.has(p.id)), ...prev.filter((p) => order.has(p.id)).sort((a, b) => order.get(a.id)! - order.get(b.id)!)])
    }
  }

  const doneCount = uploads.filter((u) => u.state === 'done').length
  const errorCount = uploads.filter((u) => u.state === 'error').length

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label="Chọn ảnh">
      <div
        className={cn('relative flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-background shadow-xl', dragging && 'ring-4 ring-mv-journey-blue')}
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={(e) => {
          if (e.currentTarget === e.target) setDragging(false)
        }}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          void handleFiles(e.dataTransfer.files)
        }}
      >
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
          <h3 className="font-display text-lg font-semibold">{multi ? 'Chọn ảnh (chọn được nhiều)' : 'Chọn ảnh'}</h3>
          <div className="relative ml-auto">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              // Not a <form>: the dialog opens inside the editor's own form, and Enter here must not save the article.
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return
                e.preventDefault()
                load(search)
              }}
              placeholder="Tìm theo tên ảnh"
              className="h-9 w-44 rounded-lg border border-border bg-background pl-8 pr-2 text-sm"
            />
          </div>
          <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => void handleFiles(e.target.files)} />
          <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-mv-journey-blue px-3 text-sm font-semibold text-white disabled:opacity-60">
            {uploading ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />} Tải ảnh lên
          </button>
          <button type="button" onClick={onClose} aria-label="Đóng" className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary">
            <X className="size-5" />
          </button>
        </div>
        <p className="border-b border-border bg-secondary/40 px-4 py-2 text-xs text-muted-foreground">
          Chọn hoặc kéo thả nhiều ảnh cùng lúc (giữ Ctrl/Shift khi chọn tệp). Mỗi ảnh tối đa {MAX_IMAGE_UPLOAD_MB}MB, tải {UPLOAD_CONCURRENCY} ảnh song song.
          <LargePhotoOption checked={large} onChange={setLarge} disabled={uploading} />
        </p>
        {uploads.length > 0 && (
          <div className="max-h-40 space-y-1 overflow-y-auto border-b border-border px-4 py-2 text-xs">
            <p className="font-medium text-foreground">
              Đã tải {doneCount}/{uploads.length} ảnh{errorCount ? `, ${errorCount} ảnh lỗi` : ''}
            </p>
            {uploads.map((u) => (
              <p key={u.key} className="flex items-center gap-2">
                {u.state === 'done' ? (
                  <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600" />
                ) : u.state === 'error' ? (
                  <AlertCircle className="size-3.5 shrink-0 text-destructive" />
                ) : (
                  <Loader2 className={cn('size-3.5 shrink-0', u.state === 'uploading' ? 'animate-spin text-mv-journey-blue' : 'text-muted-foreground')} />
                )}
                <span className="truncate">{u.name}</span>
                <span className={cn('ml-auto shrink-0', u.state === 'error' ? 'text-destructive' : 'text-muted-foreground')}>
                  {u.state === 'waiting' ? 'Chờ' : u.state === 'uploading' ? 'Đang tải' : u.state === 'done' ? (u.message ?? 'Xong') : u.message}
                </span>
              </p>
            ))}
          </div>
        )}
        <div className="overflow-y-auto p-4">
          {items === null || (isPending && !items.length) ? (
            <p className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Đang tải thư viện ảnh…
            </p>
          ) : items.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">Chưa có ảnh nào trong thư viện. Bấm “Tải ảnh lên” hoặc kéo thả ảnh vào đây.</p>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
              {items.map((item) => {
                const order = selected.findIndex((s) => s.id === item.id)
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => (multi ? toggle(item) : onPick(item))}
                      className={cn(
                        'group relative block w-full overflow-hidden rounded-xl border text-left hover:border-mv-journey-blue',
                        order >= 0 ? 'border-mv-journey-blue ring-2 ring-mv-journey-blue' : 'border-border',
                      )}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- admin thumbnail of a remote Library file */}
                      <img src={optimizedSrc(item.url, 640)} alt={item.alt || item.name} loading="lazy" className="aspect-[4/3] w-full bg-secondary object-cover" />
                      {multi && (
                        <span
                          className={cn(
                            'absolute right-2 top-2 grid size-6 place-items-center rounded-full border-2 text-xs font-bold',
                            order >= 0 ? 'border-mv-journey-blue bg-mv-journey-blue text-white' : 'border-white bg-black/20 text-transparent',
                          )}
                        >
                          {order >= 0 ? order + 1 : <Check className="size-3" />}
                        </span>
                      )}
                      <span className="block truncate px-2 py-1.5 text-xs text-muted-foreground group-hover:text-foreground">{item.name}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
          {items && items.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-sm text-muted-foreground">
              <span>
                Đang hiện {Math.min(items.length, Math.max(total, items.length))}/{Math.max(total, items.length)} ảnh{query ? ` khớp “${query}”` : ''}
              </span>
              {items.length < total && (
                <button
                  type="button"
                  onClick={() => void loadMore()}
                  disabled={loadingMore}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 font-medium text-foreground hover:bg-secondary disabled:opacity-60"
                >
                  {loadingMore && <Loader2 className="size-4 animate-spin" />} Tải thêm ảnh
                </button>
              )}
            </div>
          )}
        </div>
        {multi && (
          <div className="flex items-center gap-3 border-t border-border p-3">
            <span className="text-sm text-muted-foreground">{selected.length ? `Đã chọn ${selected.length} ảnh, chèn theo thứ tự số` : 'Bấm vào ảnh để chọn'}</span>
            {selected.length > 0 && (
              <button type="button" onClick={() => setSelected([])} className="text-sm text-muted-foreground hover:underline">
                Bỏ chọn
              </button>
            )}
            <button
              type="button"
              disabled={!selected.length || uploading}
              onClick={() => onPickMany?.(selected)}
              className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-lg bg-mv-journey-blue px-4 text-sm font-semibold text-white disabled:opacity-50"
            >
              Chèn {selected.length || ''} ảnh vào bài
            </button>
          </div>
        )}
        {dragging && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center bg-mv-journey-blue/10 text-lg font-semibold text-mv-journey-blue">Thả ảnh vào đây để tải lên</div>
        )}
      </div>
    </div>
  )
}

export function ImageField({
  label,
  value,
  onChange,
  optional,
  readOnly,
  contain,
  extraKeys = [],
}: {
  label: string
  value: ImageValue | null
  onChange: (value: ImageValue | null) => void
  optional?: boolean
  readOnly?: boolean
  /** Preview shows the whole picture (cut-outs), not a cropped frame. */
  contain?: boolean
  /** Other text keys stored next to src/alt (e.g. a photo `label`). */
  extraKeys?: string[]
}) {
  const [open, setOpen] = useState(false)
  const current = value ?? { src: '', alt: '' }

  const pick = (option: MediaImageOption) => {
    const next: ImageValue = { ...current, src: option.url, alt: current.alt || option.alt || option.name.replace(/\.[a-z0-9]+$/i, '') }
    if (option.width && option.height && ('width' in current || 'height' in current)) {
      next.width = option.width
      next.height = option.height
    }
    onChange(next)
    setOpen(false)
  }

  return (
    <div className="rounded-xl border border-border/70 p-3">
      <p className="mb-2 text-sm font-medium text-foreground">{label}</p>
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className={cn('relative grid aspect-[4/3] w-full shrink-0 place-items-center overflow-hidden rounded-lg bg-secondary sm:w-48', !current.src && 'border border-dashed border-border')}>
          {current.src ? (
            // eslint-disable-next-line @next/next/no-img-element -- preview of any path or Library URL
            <img src={optimizedSrc(current.src, 640)} alt={current.alt} className={cn(contain ? 'absolute inset-0 size-full object-contain p-2' : 'size-full object-cover')} />
          ) : (
            <ImageIcon className="size-8 text-muted-foreground" />
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          {!readOnly && (
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-mv-journey-blue px-3 py-1.5 text-sm font-semibold text-white">
                <ImageIcon className="size-4" /> {current.src ? 'Đổi ảnh' : 'Chọn ảnh'}
              </button>
              {optional && current.src && (
                <button type="button" onClick={() => onChange(null)} className="rounded-lg border border-border px-3 py-1.5 text-sm text-muted-foreground hover:bg-secondary">
                  Bỏ ảnh
                </button>
              )}
            </div>
          )}
          <label className="block text-xs">
            <span className="mb-0.5 block text-muted-foreground">Mô tả ảnh (cho Google và người khiếm thị)</span>
            <input className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm" value={current.alt} disabled={readOnly} onChange={(e) => onChange({ ...current, alt: e.target.value })} />
          </label>
          {extraKeys.map((k) => (
            <label key={k} className="block text-xs">
              <span className="mb-0.5 block text-muted-foreground">{EXTRA_KEY_LABELS[k] ?? k}</span>
              <input className="w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-sm" value={String(current[k] ?? '')} disabled={readOnly} onChange={(e) => onChange({ ...current, [k]: e.target.value })} />
            </label>
          ))}
          <details className="text-xs text-muted-foreground">
            <summary className="cursor-pointer">Đường dẫn ảnh</summary>
            <input className="mt-1 w-full rounded-lg border border-border bg-background px-2.5 py-1.5 font-mono text-xs" value={current.src} disabled={readOnly} onChange={(e) => onChange({ ...current, src: e.target.value })} />
          </details>
        </div>
      </div>
      {open && <LibraryDialog onPick={pick} onClose={() => setOpen(false)} />}
    </div>
  )
}
