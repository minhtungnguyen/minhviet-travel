'use client'

import { Fragment } from 'react'
import { optimizedSrc } from '@/lib/media/optimized-image'
import { ChevronLeft, ChevronRight, Images, Ungroup, X } from 'lucide-react'
import { ArticleImageGroup } from '@/components/content/article-image-group'
import { LAYOUT_LABELS, type ArticleImage } from '@/lib/content/article-images'
import {
  groupImages,
  imageEntries,
  moveInGroup,
  removeFromGroup,
  ungroupImages,
  updateKeptBlock,
  type BodyEdit,
  type ImageEntry,
} from '@/lib/content/article-form-codec'
import { ARTICLE_IMAGE_LAYOUTS, type ArticleBlock, type ArticleImageLayout } from '@/modules/content/schemas/content.schema'
import { cn } from '@/lib/utils'

export type BodyMediaInfo = Record<string, { url: string; width: number | null; height: number | null }>

type ImageRef = { mediaId?: string; src?: string; alt: string; caption?: string; width?: number; height?: number }

/** Five big buttons, one per layout, with a tiny sketch of how photos sit. */
export function LayoutPicker({ value, onChange, disabled }: { value?: ArticleImageLayout; onChange: (layout: ArticleImageLayout) => void; disabled?: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
      {ARTICLE_IMAGE_LAYOUTS.map((layout) => (
        <button
          key={layout}
          type="button"
          disabled={disabled}
          onClick={() => onChange(layout)}
          title={LAYOUT_LABELS[layout].hint}
          className={cn(
            'flex flex-col items-center gap-1.5 rounded-lg border px-2 py-2.5 text-center text-xs transition-colors disabled:opacity-60',
            value === layout ? 'border-primary bg-primary/10 font-semibold text-primary ring-1 ring-primary' : 'border-border bg-background hover:bg-secondary',
          )}
        >
          <LayoutSketch layout={layout} />
          {LAYOUT_LABELS[layout].label}
          {layout === 'auto' && <span className="-mt-1 text-[10px] font-normal text-muted-foreground">khuyên dùng</span>}
        </button>
      ))}
    </div>
  )
}

function LayoutSketch({ layout }: { layout: ArticleImageLayout }) {
  const box = 'rounded-[2px] bg-current opacity-40'
  return (
    <span className="flex h-7 w-10 items-end justify-center gap-0.5" aria-hidden>
      {layout === 'auto' && (
        <span className="flex h-full w-full flex-col gap-0.5">
          <span className="flex flex-1 gap-0.5">
            <span className={cn(box, 'flex-1')} />
            <span className={cn(box, 'flex-1')} />
          </span>
          <span className={cn(box, 'h-2.5')} />
        </span>
      )}
      {layout === 'stack' && <span className={cn(box, 'h-full w-5')} />}
      {layout === 'row' && (
        <>
          <span className={cn(box, 'h-full flex-1')} />
          <span className={cn(box, 'h-full flex-1')} />
          <span className={cn(box, 'h-full flex-1')} />
        </>
      )}
      {layout === 'masonry' && (
        <>
          <span className="flex h-full flex-1 flex-col gap-0.5">
            <span className={cn(box, 'flex-[2]')} />
            <span className={cn(box, 'flex-1')} />
          </span>
          <span className="flex h-full flex-1 flex-col gap-0.5">
            <span className={cn(box, 'flex-1')} />
            <span className={cn(box, 'flex-[2]')} />
          </span>
        </>
      )}
      {layout === 'slider' && (
        <>
          <span className={cn(box, 'h-4 w-1.5')} />
          <span className={cn(box, 'h-full w-5 opacity-60')} />
          <span className={cn(box, 'h-4 w-1.5')} />
        </>
      )}
    </span>
  )
}

/**
 * "Ảnh trong bài": every photo or photo group of the body, in text order,
 * with its layout, captions, order and a live preview of how it shows on
 * the website.
 */
export function BodyImagesPanel({
  edit,
  media,
  readOnly,
  onChange,
}: {
  edit: BodyEdit
  media: BodyMediaInfo
  readOnly: boolean
  onChange: (edit: BodyEdit) => void
}) {
  const entries = imageEntries(edit.text, edit.kept)
  if (!entries.length) return null

  const toImage = (ref: ImageRef): ArticleImage | null => {
    const info = ref.mediaId ? media[ref.mediaId] : undefined
    const src = ref.src ?? info?.url
    if (!src) return null
    return { src, alt: ref.alt, caption: ref.caption, width: ref.width ?? info?.width ?? undefined, height: ref.height ?? info?.height ?? undefined }
  }
  const images = (refs: ImageRef[]) => refs.map(toImage).filter((i): i is ArticleImage => i !== null)

  return (
    <div className="space-y-3 rounded-lg border border-border bg-muted/20 p-3">
      <p className="flex items-center gap-1.5 text-sm font-medium">
        <Images className="size-4" /> Ảnh trong bài: chọn kiểu trình bày
      </p>
      <p className="text-xs text-muted-foreground">
        Ảnh không bao giờ bị cắt. Mặc định “Tự động”: ảnh dọc tự xếp cạnh nhau, ảnh ngang hiện rộng hết khung. Khung xem trước bên dưới giống hệt trên website (bấm ảnh để xem lớn).
      </p>
      {entries.map((entry) => (
        // A plain function, not a nested component: a nested component would remount on every keystroke and drop input focus.
        <Fragment key={entry.kind === 'gallery' ? `g${entry.keptIndex}` : `i${entry.keptIndexes.join('-')}`}>{renderEntry(entry)}</Fragment>
      ))}
    </div>
  )

  function renderEntry(entry: ImageEntry) {
    if (entry.kind === 'images') {
      const many = entry.blocks.length >= 2
      return (
        <div className="space-y-3 rounded-lg border border-border bg-card p-3">
          <p className="text-sm font-medium">
            {many ? `${entry.blocks.length} ảnh liền nhau` : `Ảnh: ${entry.blocks[0].alt}`}
            <span className="ml-2 text-xs font-normal text-muted-foreground">{many ? 'đang tự xếp (Tự động). Bấm một kiểu để gộp thành nhóm:' : 'ảnh đơn, giữ đúng tỉ lệ'}</span>
          </p>
          {many && !readOnly && <LayoutPicker onChange={(layout) => onChange(groupImages(edit, entry.keptIndexes, layout))} />}
          {!many && (
            <CaptionInput
              value={entry.blocks[0].caption ?? ''}
              disabled={readOnly}
              onChange={(caption) => onChange(updateKeptBlock(edit, entry.keptIndexes[0], { ...entry.blocks[0], caption: caption || undefined }))}
            />
          )}
          <Preview>
            <ArticleImageGroup compact images={images(entry.blocks)} layout="auto" />
          </Preview>
        </div>
      )
    }
    const { block, keptIndex } = entry
    const layout = block.layout ?? 'auto'
    const update = (next: ArticleBlock) => onChange(updateKeptBlock(edit, keptIndex, next))
    return (
      <div className="space-y-3 rounded-lg border border-border bg-card p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium">Nhóm {block.images.length} ảnh</p>
          {!readOnly && (
            <button
              type="button"
              onClick={() => onChange(ungroupImages(edit, keptIndex))}
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              <Ungroup className="size-3.5" /> Tách thành ảnh lẻ
            </button>
          )}
        </div>
        <LayoutPicker
          value={layout}
          disabled={readOnly}
          onChange={(next) => update({ ...block, layout: next, perRow: next === 'row' ? block.perRow : undefined })}
        />
        {layout === 'row' && (
          <div className="flex items-center gap-2 text-xs">
            <span className="text-muted-foreground">Số ảnh mỗi hàng:</span>
            {([undefined, 2, 3] as const).map((n) => (
              <button
                key={n ?? 'auto'}
                type="button"
                disabled={readOnly}
                onClick={() => update({ ...block, perRow: n })}
                className={cn('rounded-full border px-3 py-1', block.perRow === n ? 'border-primary bg-primary/10 font-semibold text-primary' : 'border-border')}
              >
                {n ?? 'Tự chọn'}
              </button>
            ))}
          </div>
        )}
        <CaptionInput label="Chú thích chung của nhóm" value={block.caption ?? ''} disabled={readOnly} onChange={(caption) => update({ ...block, caption: caption || undefined })} />
        {!readOnly && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {block.images.map((image, i) => {
              const shown = toImage(image)
              return (
                <div key={`${image.mediaId ?? image.src}-${i}`} className="w-24 shrink-0 space-y-1">
                  <div className="relative h-20 overflow-hidden rounded-md bg-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element -- admin thumbnail */}
                    {shown && <img src={optimizedSrc(shown.src, 640)} alt="" className="size-full object-contain" />}
                    <button
                      type="button"
                      aria-label="Bỏ ảnh khỏi nhóm"
                      onClick={() => onChange(removeFromGroup(edit, keptIndex, i))}
                      className="absolute right-0.5 top-0.5 grid size-5 place-items-center rounded-full bg-black/60 text-white"
                    >
                      <X className="size-3" />
                    </button>
                  </div>
                  <div className="flex justify-between">
                    <button type="button" aria-label="Lùi ảnh sang trái" disabled={i === 0} onClick={() => onChange(moveInGroup(edit, keptIndex, i, -1))} className="rounded p-0.5 hover:bg-secondary disabled:opacity-30">
                      <ChevronLeft className="size-3.5" />
                    </button>
                    <span className="text-[11px] text-muted-foreground">{i + 1}</span>
                    <button
                      type="button"
                      aria-label="Đẩy ảnh sang phải"
                      disabled={i === block.images.length - 1}
                      onClick={() => onChange(moveInGroup(edit, keptIndex, i, 1))}
                      className="rounded p-0.5 hover:bg-secondary disabled:opacity-30"
                    >
                      <ChevronRight className="size-3.5" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
        <Preview>
          <ArticleImageGroup compact images={images(block.images)} layout={layout} perRow={block.perRow} caption={block.caption} />
        </Preview>
      </div>
    )
  }
}

function CaptionInput({ value, onChange, disabled, label = 'Chú thích dưới ảnh' }: { value: string; onChange: (v: string) => void; disabled?: boolean; label?: string }) {
  return (
    <label className="block space-y-1 text-xs">
      <span className="text-muted-foreground">{label} (không bắt buộc)</span>
      <input
        className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus:border-primary disabled:opacity-60"
        maxLength={300}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  )
}

function Preview({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-border bg-background p-3">
      <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Xem trước trên website</p>
      <div className="mx-auto max-w-md">{children}</div>
    </div>
  )
}
