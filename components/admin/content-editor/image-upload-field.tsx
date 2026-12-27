'use client'

import { useId, useRef, useState } from 'react'
import { optimizedSrc } from '@/lib/media/optimized-image'
import { AlertCircle, CheckCircle2, ImageIcon, Images, Loader2, Upload, X } from 'lucide-react'
import { LibraryDialog, uploadImageOnce } from '@/components/admin/content-editor/media-picker'
import { MAX_IMAGE_UPLOAD_MB } from '@/components/admin/content-editor/media-upload'
import type { MediaImageOption } from '@/app/admin/noi-dung/media-actions'
import { cn } from '@/lib/utils'

/**
 * One photo without alt text (cover, logo, header photo): "Tải ảnh lên"
 * straight from the computer or phone, drag & drop, or pick from the Media
 * Library. An uploaded photo goes into the Library and is selected at once.
 * For photos that need an alt text use ImageField (media-picker.tsx).
 */
export function ImageUploadField({
  label,
  hideLabel,
  hint,
  src,
  onPick,
  onClear,
  path,
  onPath,
  pathPlaceholder,
  readOnly,
  fit = 'cover',
  layout = 'column',
  previewClassName = 'aspect-[4/3]',
  overlay,
}: {
  label: string
  hideLabel?: boolean
  hint?: string
  /** Photo to show; empty = none. */
  src: string
  onPick: (image: MediaImageOption) => void
  onClear: () => void
  /** Text of the "Đường dẫn ảnh" box when it differs from `src`. */
  path?: string
  onPath: (path: string) => void
  pathPlaceholder?: string
  readOnly?: boolean
  /** 'contain' shows the whole photo on a blurred copy (vouchers with text). */
  fit?: 'cover' | 'contain'
  /** 'row' = small square preview beside the buttons (logos). */
  layout?: 'column' | 'row'
  previewClassName?: string
  overlay?: React.ReactNode
}) {
  const [library, setLibrary] = useState(false)
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const labelId = useId()
  const row = layout === 'row'

  async function upload(file: File | undefined) {
    if (!file || busy || readOnly) return
    setBusy(true)
    setNote(null)
    try {
      const { reused, ...image } = await uploadImageOnce(file)
      onPick(image)
      setNote({ ok: true, text: reused ? 'Ảnh này đã có trong Thư viện, dùng lại ảnh cũ.' : 'Đã tải lên và chọn ảnh này. Nhớ bấm Lưu.' })
    } catch (e) {
      setNote({ ok: false, text: e instanceof Error ? e.message : 'Không tải được ảnh. Hãy thử lại.' })
    } finally {
      setBusy(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <>
      <div
        role="group"
        aria-labelledby={labelId}
        className="space-y-2"
        onDragOver={(e) => {
          if (readOnly) return
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false)
        }}
        onDrop={(e) => {
          if (readOnly) return
          e.preventDefault()
          setDragging(false)
          void upload(e.dataTransfer.files[0])
        }}
      >
        <p id={labelId} className={cn('text-sm font-medium text-foreground', hideLabel && 'sr-only')}>
          {label}
        </p>
        <div className={cn(row ? 'flex items-start gap-3' : 'space-y-3')}>
          <div
            className={cn(
              'relative overflow-hidden rounded-lg',
              row ? 'size-20 shrink-0 border border-border bg-white' : cn('bg-muted', previewClassName),
              !src && 'border border-dashed border-border',
              dragging && 'ring-2 ring-mv-journey-blue ring-offset-2',
            )}
          >
            {src ? (
              <>
                {fit === 'contain' && !row && (
                  // eslint-disable-next-line @next/next/no-img-element -- blurred backdrop, as on the website
                  <img src={optimizedSrc(src, 640)} alt="" aria-hidden className="absolute inset-0 size-full scale-125 object-cover opacity-60 blur-xl" />
                )}
                {/* eslint-disable-next-line @next/next/no-img-element -- preview of a Library URL or a site path */}
                <img src={optimizedSrc(src, 640)} alt="" className={cn('relative size-full', row ? 'object-contain p-2' : fit === 'contain' ? 'object-contain' : 'object-cover')} />
              </>
            ) : (
              <div className="grid size-full place-items-center p-2 text-center text-xs text-muted-foreground">
                <span>
                  <ImageIcon className={cn('mx-auto', row ? 'size-6' : 'size-8')} />
                  {!row && !readOnly && <span className="mt-1.5 block">Kéo thả ảnh vào đây</span>}
                </span>
              </div>
            )}
            {overlay}
            {busy && (
              <div className="absolute inset-0 grid place-items-center bg-white/70">
                <Loader2 className="size-6 animate-spin text-mv-journey-blue" />
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            {!readOnly && (
              <div className="flex flex-wrap gap-2">
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => void upload(e.target.files?.[0])} />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-mv-journey-blue px-3 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
                >
                  <Upload className="size-4" /> {busy ? 'Đang tải…' : 'Tải ảnh lên'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setLibrary(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-secondary disabled:opacity-60"
                >
                  <Images className="size-4" /> Chọn từ Thư viện
                </button>
                {src && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setNote(null)
                      onClear()
                    }}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-2 text-sm text-muted-foreground hover:bg-secondary disabled:opacity-60"
                  >
                    <X className="size-4" /> Bỏ ảnh
                  </button>
                )}
              </div>
            )}
            {note && (
              <p role="status" className={cn('flex items-start gap-1.5 text-xs', note.ok ? 'text-emerald-700' : 'text-destructive')}>
                {note.ok ? <CheckCircle2 className="mt-px size-3.5 shrink-0" /> : <AlertCircle className="mt-px size-3.5 shrink-0" />} {note.text}
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              {hint ? `${hint} ` : ''}Tối đa {MAX_IMAGE_UPLOAD_MB}MB.
            </p>
            <details className="text-xs text-muted-foreground">
              <summary className="cursor-pointer">Dùng đường dẫn ảnh có sẵn</summary>
              <input
                aria-label={`Đường dẫn: ${label}`}
                className="mt-1 h-9 w-full rounded-lg border border-border bg-background px-2.5 font-mono text-xs disabled:opacity-60"
                value={path ?? src}
                disabled={readOnly || busy}
                placeholder={pathPlaceholder}
                onChange={(e) => {
                  setNote(null)
                  onPath(e.target.value)
                }}
              />
            </details>
          </div>
        </div>
      </div>
      {/* Outside the drop area: a photo dropped on the dialog is the dialog's to handle. */}
      {library && (
        <LibraryDialog
          onPick={(image) => {
            setNote(null)
            setLibrary(false)
            onPick(image)
          }}
          onClose={() => setLibrary(false)}
        />
      )}
    </>
  )
}
