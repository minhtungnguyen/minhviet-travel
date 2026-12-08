import type { ArticleBlock, ArticleImageLayout } from '@/modules/content/schemas/content.schema'

/**
 * Layout rules for photos inside an article (Tin tức, Ưu đãi). Pure
 * functions so the public page and the Admin preview arrange photos the
 * same way. A photo is never cropped: every layout keeps its own ratio.
 */

export type ArticleImage = {
  src: string
  alt: string
  caption?: string
  /** Original pixel size when known (saved at insert time or read from the Media Library). */
  width?: number
  height?: number
}

export type ImageOrientation = 'portrait' | 'landscape' | 'square' | 'unknown'

export type ImageSegment = {
  kind: 'images'
  /** Index of the first body block of the group (React key). */
  index: number
  images: ArticleImage[]
  layout: ArticleImageLayout
  perRow?: 2 | 3
  caption?: string
}

export type BodySegment = { kind: 'block'; index: number; block: ArticleBlock } | ImageSegment

export const LAYOUT_LABELS: Record<ArticleImageLayout, { label: string; hint: string }> = {
  auto: { label: 'Tự động', hint: 'Ảnh dọc tự xếp cạnh nhau, ảnh ngang hiện rộng hết khung' },
  stack: { label: 'Ảnh đơn', hint: 'Từng ảnh một, giữ đúng tỉ lệ' },
  row: { label: 'Hàng ngang', hint: '2 hoặc 3 ảnh một hàng, cao bằng nhau' },
  masonry: { label: 'Lưới ghép', hint: 'Ảnh dọc và ngang xen kẽ như bức tường ảnh' },
  slider: { label: 'Slider', hint: 'Lướt qua lại từng ảnh, vuốt được trên điện thoại' },
}

export function orientationOf(width?: number | null, height?: number | null): ImageOrientation {
  if (!width || !height) return 'unknown'
  const ratio = width / height
  if (ratio < 0.9) return 'portrait'
  if (ratio > 1.1) return 'landscape'
  return 'square'
}

/** width / height, or `fallback` when the size is not known yet. */
export function ratioOf(image: Pick<ArticleImage, 'width' | 'height'>, fallback = 3 / 4): number {
  return image.width && image.height ? image.width / image.height : fallback
}

/**
 * Split `count` photos into rows of at most `max`. With 3 a row, a lone
 * photo on the last row is avoided: 4 → 2+2, 5 → 3+2, 7 → 3+2+2.
 */
export function rowSizes(count: number, max: 2 | 3): number[] {
  if (count <= 0) return []
  if (count <= max) return [count]
  if (max === 2) return [...Array<number>(Math.floor(count / 2)).fill(2), ...(count % 2 ? [1] : [])]
  const rows: number[] = []
  let rest = count
  while (rest > 0) {
    if (rest === 4) {
      rows.push(2, 2)
      rest = 0
    } else {
      const n = Math.min(3, rest)
      rows.push(n)
      rest -= n
    }
  }
  return rows
}

function chunk<T>(items: T[], sizes: number[]): T[][] {
  const rows: T[][] = []
  let at = 0
  for (const size of sizes) {
    rows.push(items.slice(at, at + size))
    at += size
  }
  return rows
}

/** Layout "row": every photo in rows of `perRow` (default: 2 for 2 or 4 photos, else 3). */
export function fixedRows<T>(images: T[], perRow?: 2 | 3): T[][] {
  const max = perRow ?? (images.length === 2 || images.length === 4 ? 2 : 3)
  return chunk(images, rowSizes(images.length, max))
}

/**
 * Layout "auto": consecutive portrait photos sit side by side (2 or 3 a
 * row, same height); a landscape, square or not-yet-measured photo gets a
 * row to itself at its own ratio.
 */
export function autoRows<T extends Pick<ArticleImage, 'width' | 'height'>>(images: T[]): T[][] {
  const rows: T[][] = []
  let run: T[] = []
  const flush = () => {
    rows.push(...fixedRows(run))
    run = []
  }
  for (const image of images) {
    if (orientationOf(image.width, image.height) === 'portrait') run.push(image)
    else {
      flush()
      rows.push([image])
    }
  }
  flush()
  return rows.filter((row) => row.length > 0)
}

type Resolve = (ref: { mediaId?: string; src?: string }) => string | undefined
type Size = (ref: { mediaId?: string }) => { width?: number; height?: number } | undefined

function toImage(ref: { mediaId?: string; src?: string; alt: string; caption?: string; width?: number; height?: number }, resolve: Resolve, size: Size): ArticleImage | null {
  const src = resolve(ref)
  if (!src) return null
  const known = ref.width && ref.height ? { width: ref.width, height: ref.height } : size(ref)
  return { src, alt: ref.alt, caption: ref.caption || undefined, width: known?.width, height: known?.height }
}

/**
 * Body blocks → render segments. Consecutive single-image blocks (posts
 * saved before 12/2026 inserted one block per photo) become one "auto"
 * group, so their portrait photos pair up instead of stacking huge.
 */
export function segmentArticleBody(blocks: ArticleBlock[], resolve: Resolve, size: Size = () => undefined): BodySegment[] {
  const segments: BodySegment[] = []
  let run: { index: number; images: ArticleImage[] } | null = null
  const flush = () => {
    if (run && run.images.length) segments.push({ kind: 'images', index: run.index, images: run.images, layout: 'auto' })
    run = null
  }
  blocks.forEach((block, index) => {
    if (block.type === 'image') {
      const image = toImage(block, resolve, size)
      if (!image) return
      if (!run) run = { index, images: [] }
      run.images.push(image)
      return
    }
    flush()
    if (block.type === 'gallery') {
      const images = block.images.map((image) => toImage(image, resolve, size)).filter((image): image is ArticleImage => image !== null)
      if (images.length) segments.push({ kind: 'images', index, images, layout: block.layout ?? 'auto', perRow: block.perRow, caption: block.caption })
      return
    }
    segments.push({ kind: 'block', index, block })
  })
  flush()
  return segments
}
