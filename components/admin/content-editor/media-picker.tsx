'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { ImageIcon, Loader2, Search, Upload, X } from 'lucide-react'
import { getBrowserSupabaseClient } from '@/shared/supabase/browser-client'
import { listMediaImagesAction, type MediaImageOption } from '@/app/admin/noi-dung/media-actions'
import { cn } from '@/lib/utils'
import { buildStoragePath } from '@/lib/media/storage-path'

/**
 * The shared "Chọn ảnh" field: pick from the Media Library, upload a new
 * file (it lands in the Library too), or paste a path, then write the alt
 * text. Used by the page editor for every `{ src, alt }` field, and meant
 * to be reused by any other Admin form that needs an image.
 */

export type ImageValue = { src: string; alt: string; width?: number; height?: number } & Record<string, unknown>

const MAX_UPLOAD_MB = 10

function readImageDimensions(file: File): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight })
      URL.revokeObjectURL(url)
    }
    img.onerror = () => {
      resolve(null)
      URL.revokeObjectURL(url)
    }
    img.src = url
  })
}

async function uploadToLibrary(file: File): Promise<MediaImageOption> {
  if (!file.type.startsWith('image/')) throw new Error('Chỉ nhận tệp ảnh (JPG, PNG, WebP, SVG).')
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) throw new Error(`Ảnh vượt quá ${MAX_UPLOAD_MB}MB.`)
  const storagePath = buildStoragePath(file.name)
  const supabase = getBrowserSupabaseClient()
  const { error } = await supabase.storage.from('media-public').upload(storagePath, file)
  if (error) throw new Error(`Tải lên thất bại: ${error.message}`)
  const dims = await readImageDimensions(file)
  const res = await fetch('/api/v1/media/assets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      originalFilename: file.name,
      storagePath,
      visibility: 'PUBLIC',
      mimeType: file.type,
      fileSizeBytes: file.size,
      ...(dims ?? {}),
    }),
  })
  if (!res.ok) {
    const body = await res.json().catch(() => null)
    throw new Error(body?.error?.message ?? 'Không lưu được ảnh vào thư viện.')
  }
  const { data } = supabase.storage.from('media-public').getPublicUrl(storagePath)
  const json = await res.json().catch(() => null)
  return {
    id: json?.data?.id ?? storagePath,
    url: data.publicUrl,
    alt: '',
    name: file.name,
    width: dims?.width ?? null,
    height: dims?.height ?? null,
  }
}

export function LibraryDialog({ onPick, onClose }: { onPick: (option: MediaImageOption) => void; onClose: () => void }) {
  const [items, setItems] = useState<MediaImageOption[] | null>(null)
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [isPending, startTransition] = useTransition()
  const fileRef = useRef<HTMLInputElement>(null)

  const load = (term?: string) =>
    startTransition(async () => {
      setItems(await listMediaImagesAction(term))
    })

  useEffect(() => {
    load()
  }, [])

  async function handleUpload(file: File | undefined) {
    if (!file) return
    setUploading(true)
    setError(null)
    try {
      onPick(await uploadToLibrary(file))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Có lỗi khi tải ảnh.')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label="Chọn ảnh">
      <div className="flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-background shadow-xl">
        <div className="flex items-center gap-3 border-b border-border p-4">
          <h3 className="font-display text-lg font-semibold">Chọn ảnh</h3>
          <form
            className="ml-auto flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              load(search)
            }}
          >
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm theo tên ảnh" className="h-9 w-48 rounded-lg border border-border bg-background pl-8 pr-2 text-sm" />
            </div>
          </form>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleUpload(e.target.files?.[0])} />
          <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-mv-journey-blue px-3 text-sm font-semibold text-white disabled:opacity-60">
            {uploading ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />} Tải ảnh mới
          </button>
          <button type="button" onClick={onClose} aria-label="Đóng" className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary">
            <X className="size-5" />
          </button>
        </div>
        {error && <p className="bg-destructive/10 px-4 py-2 text-sm text-destructive">{error}</p>}
        <div className="overflow-y-auto p-4">
          {items === null || isPending ? (
            <p className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Đang tải thư viện ảnh…
            </p>
          ) : items.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">Chưa có ảnh nào trong thư viện. Bấm “Tải ảnh mới”.</p>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
              {items.map((item) => (
                <li key={item.id}>
                  <button type="button" onClick={() => onPick(item)} className="group block w-full overflow-hidden rounded-xl border border-border text-left hover:border-mv-journey-blue">
                    {/* eslint-disable-next-line @next/next/no-img-element -- admin thumbnail of a remote Library file */}
                    <img src={item.url} alt={item.alt || item.name} loading="lazy" className="aspect-[4/3] w-full bg-secondary object-cover" />
                    <span className="block truncate px-2 py-1.5 text-xs text-muted-foreground group-hover:text-foreground">{item.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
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
  extraKeys = [],
}: {
  label: string
  value: ImageValue | null
  onChange: (value: ImageValue | null) => void
  optional?: boolean
  readOnly?: boolean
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
            <img src={current.src} alt={current.alt} className="size-full object-cover" />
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
              <span className="mb-0.5 block text-muted-foreground">{k === 'label' ? 'Nhãn trên ảnh' : k}</span>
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
