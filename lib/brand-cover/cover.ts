import { createHash } from 'node:crypto'
import { LIBRARY_PATH, SUPABASE_LIBRARY_PATH } from '@/lib/media/library-url'
import { foldVietnamese } from '@/modules/content/domain/article-content'
import { GENERAL_PLACE, type BrandCoverPhoto } from '@/lib/brand-cover/cover-content'

/**
 * Ảnh bìa thương hiệu: the pure part (tested). A cover is not a stored file:
 * it is the address /anh-bia/<article id>/<photo>.jpg, drawn on request
 * (app/anh-bia/[articleId]/[file]/route.ts) from the article's current
 * title, so editing the title updates the cover too.
 *
 * <photo> = "ban-tin" (brand template, no photo) or the 10-letter key of a
 * photo: one of the Kho ảnh bìa (hash of its address, stable when the list is
 * reordered), or one sent for this article (hash of the file, sentPhotoPath).
 *
 * The stored address stays as above. Pages show it through
 * `brandCoverImages`, which adds two optional parts to the file name:
 * - "-the": the 16:10 drawing for cards and article pages. The wide
 *   1200×630 one is for Facebook/Zalo; inside a card its edges were cut.
 * - "-<8 hex>": a version made from the title, category and date. Our image
 *   optimizer keeps a file 31 days, so a changed title needs a new address.
 */

export const BAN_TIN = 'ban-tin'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const FILE = /^(ban-tin|[0-9a-f]{10})(-the)?(?:-[0-9a-f]{8})?\.jpg$/
/** Raise it when the drawing itself changes, so stored copies are dropped. */
const DESIGN_VERSION = 2

/** A Library photo keeps the key of its Supabase address after moving to /kho-anh/ (R2): articles already store covers with that key. */
export function photoKey(src: string): string {
  const address = src.trim()
  const stable = address.startsWith(LIBRARY_PATH) ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}${SUPABASE_LIBRARY_PATH}${address.slice(LIBRARY_PATH.length)}` : address
  return createHash('sha1').update(stable).digest('hex').slice(0, 10)
}

export function coverPath(articleId: string, photo: BrandCoverPhoto | null): string {
  return `/anh-bia/${articleId}/${photo ? photoKey(photo.src) : BAN_TIN}.jpg`
}

/**
 * Where a photo sent for one article (Telegram) is kept in the Library, and
 * its cover address. The article's id is part of the path, so the photo can
 * never be drawn on another article.
 */
export const sentPhotoPath = (articleId: string, key: string) => `tin-bai/${articleId}/${key}.webp`
export const sentCoverPath = (articleId: string, key: string) => `/anh-bia/${articleId}/${key}.jpg`

export function parseCoverFile(articleId: string, file: string): { articleId: string; photo: string; card: boolean } | null {
  if (!UUID.test(articleId)) return null
  const m = FILE.exec(file)
  return m ? { articleId: articleId.toLowerCase(), photo: m[1], card: Boolean(m[2]) } : null
}

/** The photo key of a brand cover path, "ban-tin", or null for any other image. */
export function coverPhotoOfPath(path: string | null | undefined): string | null {
  const m = /^\/anh-bia\/[0-9a-f-]{36}\/(ban-tin|[0-9a-f]{10})\.jpg$/i.exec(path ?? '')
  return m ? m[1] : null
}

/**
 * Addresses to show a stored cover with: `src` for cards and article pages,
 * `share` for link previews. Null when the path is not a brand cover.
 */
export function brandCoverImages(path: string | null | undefined, drawn: { title: string; category: string; date: string }): { src: string; share: string } | null {
  if (!path || !coverPhotoOfPath(path)) return null
  const version = createHash('sha1').update(JSON.stringify([DESIGN_VERSION, drawn.title, drawn.category, drawn.date])).digest('hex').slice(0, 8)
  const base = path.replace(/\.jpg$/i, '')
  return { src: `${base}-the-${version}.jpg`, share: `${base}-${version}.jpg` }
}

export const normalizePlace = (place: string) => foldVietnamese(place).replace(/[^a-z0-9]+/g, ' ').trim()

/** Place labels the AI may choose from (each once, "Chung" left out). */
export function placeLabels(photos: BrandCoverPhoto[]): string[] {
  const seen = new Map<string, string>()
  for (const p of photos) {
    const key = normalizePlace(p.place)
    if (key && key !== normalizePlace(GENERAL_PLACE) && !seen.has(key)) seen.set(key, p.place.trim())
  }
  return [...seen.values()]
}

export type CoverChoice = { photo: BrandCoverPhoto | null; reason: 'place' | 'general' | 'no_place_photo' | 'no_place' }

/**
 * Owner rule (22/12/2026): a photo only when its place label is EXACTLY the
 * article's place; never a photo of somewhere else. Among matches the least
 * used goes first (then list order), so covers do not repeat.
 */
export function chooseCoverPhoto(photos: BrandCoverPhoto[], place: string | null | undefined, usage: Record<string, number> = {}): CoverChoice {
  const wanted = place ? normalizePlace(place) : ''
  const general = normalizePlace(GENERAL_PLACE)
  const pick = (list: BrandCoverPhoto[]) =>
    list
      .map((p, i) => ({ p, i, used: usage[photoKey(p.src)] ?? 0 }))
      .sort((a, b) => a.used - b.used || a.i - b.i)[0]?.p ?? null
  if (wanted && wanted !== general) {
    const photo = pick(photos.filter((p) => p.place.trim() && normalizePlace(p.place) === wanted))
    return { photo, reason: photo ? 'place' : 'no_place_photo' }
  }
  const photo = pick(photos.filter((p) => normalizePlace(p.place) === general))
  return { photo, reason: photo ? 'general' : 'no_place' }
}

export function findPhotoByKey(photos: BrandCoverPhoto[], key: string): BrandCoverPhoto | null {
  return photos.find((p) => photoKey(p.src) === key) ?? null
}

/** Title size steps so long titles still fit in three lines. */
export function titleFontSize(title: string, withPhoto: boolean): number {
  const n = title.length
  if (withPhoto) return n <= 55 ? 50 : n <= 80 ? 44 : 38
  return n <= 50 ? 58 : n <= 75 ? 52 : n <= 95 ? 46 : 40
}

export function coverDate(iso: string | null | undefined): string {
  const d = iso ? new Date(iso) : new Date()
  const vn = new Date(d.getTime() + 7 * 3_600_000)
  const p = (x: number) => String(x).padStart(2, '0')
  return `${p(vn.getUTCDate())}/${p(vn.getUTCMonth() + 1)}/${vn.getUTCFullYear()}`
}
