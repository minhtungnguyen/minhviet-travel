/**
 * Browser-side: makes a photo light before it goes to the Media Library.
 * Phone and camera originals are 2-10 MB; the website never shows more than
 * the sizes below, so the rest is only storage and bandwidth.
 */

export type PhotoSize = 'normal' | 'large'

/** Longest side in pixels, target weight, and the [side, quality] steps tried until the target is met. */
export const PHOTO_PRESETS: Record<PhotoSize, { maxSide: number; targetBytes: number; steps: [side: number, quality: number][] }> = {
  // Articles, tours, hotels, cards.
  normal: { maxSide: 1600, targetBytes: 300 * 1024, steps: [[1600, 0.84], [1600, 0.76], [1600, 0.68], [1400, 0.72], [1200, 0.72]] },
  // Full-width page headers and banners: 1600 looks soft on large screens (owner, 09/12/2026).
  large: { maxSide: 2560, targetBytes: 900 * 1024, steps: [[2560, 0.84], [2560, 0.76], [2560, 0.68]] },
}

/** Width and height that fit `side` on the longest edge. Never enlarges. */
export function fitWithin(width: number, height: number, side: number): { width: number; height: number } {
  const scale = Math.min(1, side / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

/** SVG stays sharp at any size, GIF may move; HEIC is refused earlier with its own message. */
export const canCompress = (type: string) => /^image\/(jpeg|png|webp|avif|bmp|tiff)$/i.test(type)

export function renamedFor(name: string, type: string): string {
  const ext = type === 'image/webp' ? 'webp' : type === 'image/jpeg' ? 'jpg' : null
  return ext ? `${name.replace(/\.[a-z0-9]+$/i, '')}.${ext}` : name
}

/**
 * First step at or under the target, else the lightest one tried. `encode`
 * returns null when the browser cannot write the format.
 */
export async function pickEncoding<T extends { size: number }>(preset: { targetBytes: number; steps: [number, number][] }, encode: (side: number, quality: number) => Promise<T | null>): Promise<T | null> {
  let best: T | null = null
  for (const [side, quality] of preset.steps) {
    const out = await encode(side, quality)
    if (!out) return best
    if (!best || out.size < best.size) best = out
    if (out.size <= preset.targetBytes) return out
  }
  return best
}

function hasTransparency(ctx: CanvasRenderingContext2D, width: number, height: number): boolean {
  const { data } = ctx.getImageData(0, 0, width, height)
  for (let i = 3; i < data.length; i += 4) if (data[i] < 250) return true
  return false
}

const toBlob = (canvas: HTMLCanvasElement, type: string, quality: number) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality))

/**
 * WebP copy of the photo, or the file itself when it is already light, is not
 * a photo we can convert, or anything goes wrong: an upload never fails
 * because of this step. Turning a phone photo upright is done by the browser.
 */
export async function compressPhoto(file: File, size: PhotoSize = 'normal'): Promise<File> {
  if (!canCompress(file.type)) return file
  const preset = PHOTO_PRESETS[size]
  let bitmap: ImageBitmap | null = null
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    const source = bitmap
    const small = Math.max(source.width, source.height) <= preset.maxSide
    if (small && file.size <= preset.targetBytes && file.type !== 'image/png') return file

    const draw = (side: number) => {
      const canvas = document.createElement('canvas')
      Object.assign(canvas, fitWithin(source.width, source.height, side))
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('no canvas')
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
      return { canvas, ctx }
    }
    // One canvas per size: only the quality changes between most steps.
    let current: { side: number; canvas: HTMLCanvasElement } | null = null
    const canvasFor = (side: number) => (current?.side === side ? current : (current = { side, canvas: draw(side).canvas })).canvas
    const encodeAs = (type: string) =>
      pickEncoding(preset, async (side, quality) => {
        const blob = await toBlob(canvasFor(side), type, quality)
        // A browser that cannot write WebP (Safari) hands back a PNG.
        return blob && blob.type === type ? blob : null
      })

    let out = await encodeAs('image/webp')
    if (!out) {
      const probe = draw(256)
      if (file.type !== 'image/jpeg' && hasTransparency(probe.ctx, probe.canvas.width, probe.canvas.height)) return file
      out = await encodeAs('image/jpeg')
    }
    if (!out || out.size >= file.size) return file
    return new File([out], renamedFor(file.name, out.type), { type: out.type, lastModified: file.lastModified })
  } catch {
    return file
  } finally {
    bitmap?.close()
  }
}
