import { getBrowserSupabaseClient } from '@/shared/supabase/browser-client'
import { compressPhoto, type PhotoSize } from '@/lib/media/compress-image'
import { safeFileName } from '@/lib/media/file-name'

/**
 * Browser-side upload to the Media Library, shared by the image picker and
 * the Media page. Public files go through our server to R2 once MEDIA_STORE=r2
 * (lib/media/media-store.ts). Otherwise, and for private files, they go
 * straight to Supabase Storage, then their metadata row is created through
 * /api/v1/media/assets. Photos are made light first (lib/media/compress-image.ts).
 */

export const MAX_IMAGE_UPLOAD_MB = 10
/** Files uploaded at the same time: fast on 4G without tripping rate limits. */
export const UPLOAD_CONCURRENCY = 3
/** One year: a stored file never changes, a new upload gets a new name. */
const CACHE_SECONDS = '31536000'

export function readImageDimensions(file: File): Promise<{ width: number; height: number } | null> {
  if (!file.type.startsWith('image/')) return Promise.resolve(null)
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

export type UploadedMedia = { id: string; url: string; alt: string; name: string; width: number | null; height: number | null }

/** Refuses a file the Library cannot take, with the reason in Vietnamese. */
function assertUploadable(file: File, opts: { maxMb?: number; imagesOnly?: boolean }) {
  const maxMb = opts.maxMb ?? MAX_IMAGE_UPLOAD_MB
  if ((opts.imagesOnly ?? true) && !file.type.startsWith('image/')) throw new Error('Chỉ nhận tệp ảnh (JPG, PNG, WebP, SVG).')
  if ((opts.imagesOnly ?? true) && isHeic(file)) throw new Error('Ảnh iPhone dạng HEIC không hiện được trên web. Hãy lưu thành JPG rồi tải lại.')
  if (file.size > maxMb * 1024 * 1024) throw new Error(`Vượt quá ${maxMb}MB.`)
}

/** Checked, then light: what `uploadFileToLibrary` would store. */
export async function preparePhoto(file: File, size?: PhotoSize): Promise<File> {
  assertUploadable(file, {})
  return compressPhoto(file, size)
}

/** Asked for each upload, so a switch made meanwhile (or undone) takes effect at once. */
async function storesOnR2(): Promise<boolean> {
  const res = await fetch('/api/v1/media/upload', { cache: 'no-store' }).catch(() => null)
  const body = res?.ok ? await res.json().catch(() => null) : null
  return body?.data?.store === 'r2'
}

async function uploadThroughServer(file: File, folderId?: string): Promise<UploadedMedia> {
  const dims = await readImageDimensions(file)
  const query = new URLSearchParams({ filename: file.name })
  if (folderId) query.set('folderId', folderId)
  if (dims?.width && dims.height) {
    query.set('width', String(dims.width))
    query.set('height', String(dims.height))
  }
  const res = await fetch(`/api/v1/media/upload?${query}`, {
    method: 'POST',
    headers: { 'Content-Type': file.type || 'application/octet-stream' },
    body: file,
  })
  const body = await res.json().catch(() => null)
  if (!res.ok || !body?.data) throw new Error(body?.error?.message ?? `Tải lên thất bại (lỗi ${res.status}).`)
  return { id: body.data.id, url: body.data.url, alt: '', name: file.name, width: dims?.width ?? null, height: dims?.height ?? null }
}

export async function uploadFileToLibrary(
  original: File,
  opts: { visibility?: 'PUBLIC' | 'PRIVATE'; folderId?: string; maxMb?: number; imagesOnly?: boolean; photoSize?: PhotoSize; /** Already light: compressing twice loses quality. */ prepared?: boolean } = {},
): Promise<UploadedMedia> {
  const visibility = opts.visibility ?? 'PUBLIC'
  assertUploadable(original, opts)
  // Private files (contracts, scans) are kept exactly as given.
  const file = visibility === 'PUBLIC' && !opts.prepared ? await compressPhoto(original, opts.photoSize) : original
  if (visibility === 'PUBLIC' && (await storesOnR2())) return uploadThroughServer(file, opts.folderId)
  const bucket = visibility === 'PUBLIC' ? 'media-public' : 'media-private'
  const storagePath = `${crypto.randomUUID()}-${safeFileName(file.name)}`
  const supabase = getBrowserSupabaseClient()
  const { error } = await supabase.storage.from(bucket).upload(storagePath, file, { contentType: file.type || undefined, cacheControl: CACHE_SECONDS })
  if (error) throw new Error(`Tải lên thất bại: ${error.message}`)
  const dims = await readImageDimensions(file)
  const res = await fetch('/api/v1/media/assets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      folderId: opts.folderId,
      originalFilename: file.name,
      storagePath,
      visibility,
      mimeType: file.type || 'application/octet-stream',
      fileSizeBytes: file.size,
      ...(dims ?? {}),
    }),
  })
  if (!res.ok) {
    const body = await res.json().catch(() => null)
    throw new Error(body?.error?.message ?? 'Không lưu được ảnh vào thư viện.')
  }
  const json = await res.json().catch(() => null)
  const { data } = supabase.storage.from(bucket).getPublicUrl(storagePath)
  return {
    id: json?.data?.id ?? storagePath,
    url: data.publicUrl,
    alt: '',
    name: file.name,
    width: dims?.width ?? null,
    height: dims?.height ?? null,
  }
}

/** iPhone originals: Chrome, Edge and Firefox cannot show them. */
export function isHeic(file: { type: string; name: string }): boolean {
  return /^image\/hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name)
}

/** The candidate whose public file has exactly the same bytes as `file`, if any. */
export async function findIdenticalImage<T extends { url: string }>(file: Blob, candidates: T[], fetchFile: (url: string) => Promise<Response> = fetch): Promise<T | null> {
  if (!candidates.length) return null
  const mine = new Uint8Array(await file.arrayBuffer())
  for (const candidate of candidates) {
    try {
      const res = await fetchFile(candidate.url)
      if (!res.ok) continue
      const theirs = new Uint8Array(await res.arrayBuffer())
      if (theirs.length === mine.length && theirs.every((byte, i) => byte === mine[i])) return candidate
    } catch {
      // Unreadable candidate: treat it as a different photo.
    }
  }
  return null
}

/** Runs `worker` over `items`, at most `limit` at a time. One failure never stops the others. */
export async function runWithLimit<T>(items: T[], limit: number, worker: (item: T, index: number) => Promise<void>): Promise<void> {
  let next = 0
  const lanes = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next++
      try {
        await worker(items[index], index)
      } catch {
        // worker reports its own error
      }
    }
  })
  await Promise.all(lanes)
}
