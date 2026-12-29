import 'server-only'
import { LIBRARY_PATH, SUPABASE_LIBRARY_PATH, encodeStoragePath, isSafeStoragePath, libraryStoragePath } from '@/lib/media/library-url'
import { R2Bucket, fetchWithin, r2Config } from '@/lib/media/r2.mjs'

/**
 * Where public Library files live (design approved by the owner 29/12/2026).
 *
 * - No R2 keys: everything on Supabase, as before.
 * - Keys set: /kho-anh/ reads R2, then Supabase. New uploads and new links
 *   still use Supabase.
 * - Keys and MEDIA_STORE=r2: new uploads go to R2, new links are /kho-anh/.
 *   Removing MEDIA_STORE goes back; run `chep-nguoc` first (docs/van-hanh/kho-anh-r2.md),
 *   so photos uploaded meanwhile are on Supabase too.
 */

function bucket(): R2Bucket | null {
  const config = r2Config(process.env)
  return config && new R2Bucket(config)
}

export function storesOnR2(): boolean {
  return process.env.MEDIA_STORE === 'r2' && r2Config(process.env) !== null
}

const supabaseUrl = (storagePath: string) => `${process.env.NEXT_PUBLIC_SUPABASE_URL}${SUPABASE_LIBRARY_PATH}${encodeStoragePath(storagePath)}`

/** The address the site gives a public Library file. */
export function publicMediaUrl(storagePath: string): string {
  return storesOnR2() ? LIBRARY_PATH + encodeStoragePath(storagePath) : supabaseUrl(storagePath)
}

export async function storePublicFile(storagePath: string, bytes: Uint8Array, contentType: string): Promise<void> {
  const r2 = bucket()
  if (!r2) throw new Error('R2 is not configured')
  if (!isSafeStoragePath(storagePath)) throw new Error('Unsafe storage path')
  await r2.put(storagePath, bytes, contentType)
}

export async function deletePublicFile(storagePath: string): Promise<void> {
  await bucket()?.delete(storagePath)
}

/** How long to wait for an answer to start. Short for R2, since Supabase comes next. */
const R2_READ_TIMEOUT_MS = 8_000
const SUPABASE_READ_TIMEOUT_MS = 20_000

/**
 * The stored file as an HTTP answer (200, 206 or 304), or null when neither
 * place has it. Throws when it is not on R2 and Supabase cannot answer (down,
 * restricted), so that nobody caches "missing" for a photo that exists.
 */
export async function openPublicFile(storagePath: string, headers: Record<string, string> = {}): Promise<Response | null> {
  if (!isSafeStoragePath(storagePath)) return null
  const isFile = (res: Response) => res.ok || res.status === 304
  let r2Failed = false
  const r2 = bucket()
  if (r2) {
    try {
      const res = await r2.get(storagePath, { headers, timeoutMs: R2_READ_TIMEOUT_MS })
      if (isFile(res)) return res
      await res.body?.cancel()
      if (res.status !== 404) {
        r2Failed = true
        console.error(`[kho-anh] R2 answered HTTP ${res.status}, trying Supabase`)
      }
    } catch (error) {
      r2Failed = true
      console.error('[kho-anh] R2 unreachable, trying Supabase:', error instanceof Error ? error.message : error)
    }
  }
  const res = await fetchWithin(supabaseUrl(storagePath), { headers }, SUPABASE_READ_TIMEOUT_MS)
  if (isFile(res)) return res
  await res.body?.cancel()
  // Supabase says 400 or 404 for a file it does not have.
  if (!r2Failed && (res.status === 400 || res.status === 404)) return null
  throw new Error(`Library file unavailable (Supabase HTTP ${res.status})`)
}

/** Bytes of a Library photo given by either address; null when it is not one, missing, or too big. */
export async function readLibraryFile(src: string, maxBytes: number): Promise<Buffer | null> {
  const storagePath = libraryStoragePath(src)
  if (!storagePath) return null
  try {
    const res = await openPublicFile(storagePath)
    if (!res) return null
    if (Number(res.headers.get('content-length') ?? 0) > maxBytes) {
      await res.body?.cancel()
      return null
    }
    const bytes = Buffer.from(await res.arrayBuffer())
    return bytes.length <= maxBytes ? bytes : null
  } catch {
    return null
  }
}
