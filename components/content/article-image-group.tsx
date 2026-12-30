'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { optimizedSrc } from '@/lib/media/optimized-image'
import { ChevronLeft, ChevronRight, Expand } from 'lucide-react'
import { autoRows, fixedRows, ratioOf, type ArticleImage } from '@/lib/content/article-images'
import type { ArticleImageLayout } from '@/modules/content/schemas/content.schema'
import { useEarlyPhotoClick, usePhotoViewer } from '@/components/media/photo-gallery'
import { viewerPhotos } from '@/lib/media/viewer-photos'
import { cn } from '@/lib/utils'

/**
 * A group of photos inside an article, in one of five layouts. Plain <img>
 * with one resized file (a srcSet would change the photo's natural size,
 * which the layouts measure) and never object-cover, so a photo is shown whole at its own
 * ratio. Photos whose size was not saved are measured when they load.
 * Click/tap a photo to see it full screen.
 */
export function ArticleImageGroup({
  images: input,
  layout,
  perRow,
  caption,
  compact = false,
}: {
  images: ArticleImage[]
  layout: ArticleImageLayout
  perRow?: 2 | 3
  caption?: string
  /** Smaller sizes for the Admin preview. */
  compact?: boolean
}) {
  const [measured, setMeasured] = useState<Record<string, { width: number; height: number }>>({})
  const { open, viewer } = usePhotoViewer({
    photos: viewerPhotos(input, caption || 'Ảnh trong bài viết'),
    title: caption || 'Ảnh trong bài viết',
    history: !compact,
  })
  const images = input.map((image) => (image.width && image.height ? image : { ...image, ...measured[image.src] }))
  const onSize = useCallback((src: string, width: number, height: number) => {
    setMeasured((prev) => (prev[src]?.width === width && prev[src]?.height === height ? prev : { ...prev, [src]: { width, height } }))
  }, [])
  const indexed = images.map((image, i) => ({ ...image, i }))

  const photo = (image: ArticleImage & { i: number }, className?: string, style?: React.CSSProperties, eager = false) => (
    <Photo key={image.i} image={image} className={className} style={style} eager={eager} onSize={onSize} onOpen={() => open(image.i)} />
  )

  let content: React.ReactNode
  if (layout === 'slider' && images.length > 1) {
    content = <Slider images={indexed} compact={compact} render={photo} />
  } else if (layout === 'masonry' && images.length > 1) {
    content = (
      <div className={cn('gap-3 sm:gap-4 [&>*]:mb-3 sm:[&>*]:mb-4', images.length <= 4 || compact ? 'columns-2' : 'columns-2 md:columns-3')}>
        {indexed.map((image) => photo(image, 'break-inside-avoid rounded-xl'))}
      </div>
    )
  } else if (layout === 'stack' || images.length === 1) {
    content = <div className="flex flex-col gap-4">{indexed.map((image) => single(image))}</div>
  } else {
    const rows = layout === 'row' ? fixedRows(indexed, perRow) : autoRows(indexed)
    content = (
      <div className="flex flex-col gap-2 sm:gap-3">
        {rows.map((row) =>
          row.length === 1 ? (
            single(row[0])
          ) : (
            <div key={row[0].i}>
              {/* Each photo's flex share = its width/height ratio, so every photo in the row ends up the same height. */}
              <div className="flex items-start gap-2 sm:gap-3">{row.map((image) => photo(image, 'min-w-0 rounded-xl', { flex: `${ratioOf(image)} 1 0%` }))}</div>
              {row.some((image) => image.caption) && (
                <p className="mt-2 text-center text-sm text-muted-foreground">{row.flatMap((image) => (image.caption ? [image.caption] : [])).join(' · ')}</p>
              )}
            </div>
          ),
        )}
      </div>
    )
  }

  function single(image: ArticleImage & { i: number }) {
    return (
      <div key={image.i}>
        <Photo
          image={image}
          width={compact ? 1200 : 1920}
          onSize={onSize}
          onOpen={() => open(image.i)}
          // Whole photo, never cropped; a tall portrait is held to the screen height and centred.
          className={cn('mx-auto w-fit max-w-full rounded-2xl', compact ? 'max-h-64' : 'max-h-[78vh]')}
          imgClassName="max-h-[inherit] w-auto"
        />
        {image.caption && <p className="mt-2 text-center text-sm text-muted-foreground">{image.caption}</p>}
      </div>
    )
  }

  // Masonry and slider list photo captions under the group; the other layouts show them under each photo or row.
  const captions = (layout === 'masonry' || layout === 'slider') && images.length > 1 ? images.filter((image) => image.caption) : []
  return (
    <figure className="my-2">
      {content}
      {(caption || captions.length > 0) && (
        <figcaption className="mt-2 text-center text-sm text-muted-foreground">
          {[caption, ...captions.map((image) => image.caption)].filter(Boolean).join(' · ')}
        </figcaption>
      )}
      {viewer}
    </figure>
  )
}

function Photo({
  image,
  className,
  imgClassName,
  style,
  eager = false,
  width = 1200,
  onSize,
  onOpen,
}: {
  image: ArticleImage
  className?: string
  imgClassName?: string
  style?: React.CSSProperties
  eager?: boolean
  /** Pixel width of the file to load; a photo alone on its row needs more. */
  width?: 1200 | 1920
  onSize: (src: string, width: number, height: number) => void
  onOpen: () => void
}) {
  const ref = useRef<HTMLImageElement>(null)
  const button = useEarlyPhotoClick(onOpen)
  useEffect(() => {
    // Cached images can finish before hydration, so onLoad never fires.
    const el = ref.current
    if (el?.complete && el.naturalWidth) onSize(image.src, el.naturalWidth, el.naturalHeight)
  }, [image.src, onSize])
  return (
    <button
      ref={button}
      data-photo-open=""
      type="button"
      onClick={onOpen}
      aria-label={`Phóng to ảnh: ${image.alt}`}
      className={cn('group relative block cursor-zoom-in overflow-hidden bg-mv-mist-blue/30 focus-visible:outline-2 focus-visible:outline-mv-journey-blue', className)}
      style={style}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- its own size decides the layout, photo shown whole */}
      <img
        ref={ref}
        src={optimizedSrc(image.src, width)}
        alt={image.alt}
        width={image.width}
        height={image.height}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        onLoad={(e) => onSize(image.src, e.currentTarget.naturalWidth, e.currentTarget.naturalHeight)}
        className={cn('block h-auto w-full transition-transform duration-500 group-hover:scale-[1.02]', imgClassName)}
      />
      <span className="pointer-events-none absolute right-2 top-2 hidden rounded-full bg-black/45 p-1.5 text-white opacity-0 transition-opacity group-hover:opacity-100 sm:block">
        <Expand className="size-3.5" aria-hidden />
      </span>
    </button>
  )
}

type Indexed = ArticleImage & { i: number }

function Slider({ images, compact, render }: { images: Indexed[]; compact: boolean; render: (image: Indexed, className?: string, style?: React.CSSProperties, eager?: boolean) => React.ReactNode }) {
  const track = useRef<HTMLDivElement>(null)
  const [current, setCurrent] = useState(0)
  const go = (to: number) => {
    const el = track.current
    const slide = el?.children[Math.max(0, Math.min(images.length - 1, to))] as HTMLElement | undefined
    if (el && slide) el.scrollTo({ left: slide.offsetLeft - (el.clientWidth - slide.clientWidth) / 2, behavior: 'smooth' })
  }
  const onScroll = () => {
    const el = track.current
    if (!el) return
    const middle = el.scrollLeft + el.clientWidth / 2
    let best = 0
    Array.from(el.children).forEach((child, i) => {
      const c = child as HTMLElement
      if (Math.abs(c.offsetLeft + c.clientWidth / 2 - middle) < Math.abs((el.children[best] as HTMLElement).offsetLeft + (el.children[best] as HTMLElement).clientWidth / 2 - middle)) best = i
    })
    setCurrent(best)
  }
  return (
    <div className="relative">
      <div
        ref={track}
        onScroll={onScroll}
        className={cn(
          'flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain rounded-2xl bg-mv-deep-navy/[0.04] p-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
          compact ? 'h-56' : 'h-[300px] sm:h-[min(70vh,520px)]',
        )}
      >
        {images.map((image) => (
          <div key={image.i} className="flex h-full shrink-0 snap-center items-center">
            {/* Slide = the photo at full slide height (or 86% of the screen width for a wide photo), at its own ratio. */}
            {render(image, 'rounded-xl [&>img]:size-full', { aspectRatio: ratioOf(image), height: `min(100%, calc(86vw / ${ratioOf(image)}))` }, true)}
          </div>
        ))}
      </div>
      <button
        type="button"
        aria-label="Ảnh trước"
        onClick={() => go(current - 1)}
        disabled={current === 0}
        className="absolute left-3 top-1/2 hidden size-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-mv-deep-navy shadow-lg transition hover:bg-white disabled:opacity-0 sm:grid"
      >
        <ChevronLeft className="size-5" />
      </button>
      <button
        type="button"
        aria-label="Ảnh tiếp"
        onClick={() => go(current + 1)}
        disabled={current === images.length - 1}
        className="absolute right-3 top-1/2 hidden size-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-mv-deep-navy shadow-lg transition hover:bg-white disabled:opacity-0 sm:grid"
      >
        <ChevronRight className="size-5" />
      </button>
      <div className="mt-3 flex items-center justify-center gap-1.5" aria-hidden>
        {images.map((image, i) => (
          <button
            key={image.i}
            type="button"
            tabIndex={-1}
            onClick={() => go(i)}
            className={cn('h-1.5 rounded-full transition-all', i === current ? 'w-6 bg-mv-journey-blue' : 'w-1.5 bg-mv-deep-navy/20')}
          />
        ))}
        <span className="ml-2 text-xs tabular-nums text-muted-foreground">
          {current + 1}/{images.length}
        </span>
      </div>
    </div>
  )
}
