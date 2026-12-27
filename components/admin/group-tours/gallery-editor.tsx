'use client'

import { useState } from 'react'
import { optimizedSrc } from '@/lib/media/optimized-image'
import { ArrowDown, ArrowUp, ImagePlus, Star, Trash2 } from 'lucide-react'
import { LibraryDialog } from '@/components/admin/content-editor/media-picker'
import type { MediaImageOption } from '@/app/admin/noi-dung/media-actions'
import type { GroupTourImage } from '@/modules/group-tours/schemas/group-tour.schema'
import { GALLERY_MAX, galleryAdvice, type GalleryAdvice } from '@/lib/group-tours/gallery-rules'
import { cn } from '@/lib/utils'

/**
 * Tour photos (owner 14/12/2026): pick 6–10 good photos from the Thư viện
 * ảnh, put them in order (the first is the cover), write a short caption.
 * Too few photos only warns. The old "one link per line" text stays
 * available under "Sửa dạng chữ" for pasting many links at once.
 */
export function GalleryEditor<T extends { src: string; alt: string } = GroupTourImage>({
  images,
  onChange,
  text,
  onTextChange,
  adviceFor = galleryAdvice,
  toImage,
  max = GALLERY_MAX + 5,
  captionPlaceholder = 'Mô tả ngắn, ví dụ: Cảng Victoria về đêm',
  disabled = false,
}: {
  images: T[]
  onChange: (images: T[]) => void
  /** Optional "one link per line" text mode (tour edit page only). */
  text?: string
  onTextChange?: (text: string) => void
  /** Photo-count advice; tours use 6–10 (owner 14/12), showroom passes its own. */
  adviceFor?: (count: number) => GalleryAdvice
  /** Builds a new entry from a Library pick (extra fields such as `illustrative`). */
  toImage?: (src: string, alt: string) => T
  max?: number
  captionPlaceholder?: string
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  const advice = adviceFor(images.length)

  const add = (options: MediaImageOption[]) => {
    const known = new Set(images.map((i) => i.src))
    const fresh = options
      .filter((o) => !known.has(o.url))
      .map((o) => {
        const alt = o.alt || o.name.replace(/\.[a-z0-9]+$/i, '') || 'Ảnh'
        return toImage ? toImage(o.url, alt) : ({ src: o.url, alt } as T)
      })
    onChange([...images, ...fresh].slice(0, max))
    setOpen(false)
  }
  const move = (from: number, to: number) => {
    if (to < 0 || to >= images.length) return
    const next = [...images]
    const [item] = next.splice(from, 1)
    next.splice(to, 0, item)
    onChange(next)
  }
  const patch = (index: number, value: Partial<T>) => onChange(images.map((img, i) => (i === index ? { ...img, ...value } : img)))

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        {!disabled && (
          <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-mv-journey-blue px-3 py-1.5 text-sm font-semibold text-white">
            <ImagePlus className="size-4" /> Tải ảnh lên / chọn từ Thư viện
          </button>
        )}
        <span
          className={cn(
            'rounded-full px-2.5 py-0.5 text-xs font-semibold',
            advice.level === 'ok' ? 'bg-emerald-100 text-emerald-800' : advice.level === 'warn' ? 'bg-amber-100 text-amber-900' : 'bg-red-100 text-red-800',
          )}
        >
          {advice.message}
        </span>
      </div>

      {images.length > 0 && (
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {images.map((img, i) => (
            <li key={`${img.src}-${i}`} className="overflow-hidden rounded-xl border border-border bg-background">
              <div className="relative aspect-[4/3] bg-secondary">
                {/* eslint-disable-next-line @next/next/no-img-element -- preview of a Library URL or a site path */}
                <img src={optimizedSrc(img.src, 640)} alt={img.alt} className="size-full object-cover" />
                <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-xs font-semibold text-white">
                  {i === 0 ? (
                    <>
                      <Star className="size-3" /> Ảnh bìa
                    </>
                  ) : (
                    `Ảnh ${i + 1}`
                  )}
                </span>
              </div>
              <div className="space-y-2 p-2">
                <input
                  aria-label={`Mô tả ảnh ${i + 1}`}
                  className="w-full rounded-lg border border-border bg-background px-2 py-1 text-sm"
                  value={img.alt}
                  placeholder={captionPlaceholder}
                  disabled={disabled}
                  onChange={(e) => patch(i, { alt: e.target.value } as Partial<T>)}
                />
                <div className={cn('flex items-center gap-1', disabled && 'hidden')}>
                  <button type="button" aria-label="Đưa lên trước" disabled={i === 0} onClick={() => move(i, i - 1)} className="rounded-md border border-border p-1 disabled:opacity-40">
                    <ArrowUp className="size-4" />
                  </button>
                  <button type="button" aria-label="Đưa xuống sau" disabled={i === images.length - 1} onClick={() => move(i, i + 1)} className="rounded-md border border-border p-1 disabled:opacity-40">
                    <ArrowDown className="size-4" />
                  </button>
                  {i > 0 && (
                    <button type="button" onClick={() => move(i, 0)} className="rounded-md border border-border px-2 py-1 text-xs">
                      Làm ảnh bìa
                    </button>
                  )}
                  <button type="button" aria-label="Bỏ ảnh" onClick={() => onChange(images.filter((_, j) => j !== i))} className="ml-auto rounded-md border border-border p-1 text-red-700">
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}

      {onTextChange && (
        <details className="text-xs text-muted-foreground">
          <summary className="cursor-pointer">Sửa dạng chữ (mỗi dòng: Link ảnh | Mô tả | Nguồn)</summary>
          <textarea rows={5} className="mt-1 w-full rounded-lg border border-border bg-background px-2.5 py-1.5 font-mono text-xs" value={text ?? ''} disabled={disabled} onChange={(e) => onTextChange(e.target.value)} />
        </details>
      )}
      {open && <LibraryDialog onPick={(o) => add([o])} onPickMany={add} onClose={() => setOpen(false)} />}
    </div>
  )
}
