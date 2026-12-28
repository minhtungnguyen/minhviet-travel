/**
 * Addresses of files in the public Media Library, in one place. A file has
 * two possible addresses, both understood everywhere:
 *   /kho-anh/<path>                                      our own server (R2, then Supabase)
 *   https://<ref>.supabase.co/storage/v1/object/public/media-public/<path>
 * Which one the site writes: `publicMediaUrl` in lib/media/media-store.ts.
 */

export const LIBRARY_PATH = '/kho-anh/'
export const SUPABASE_LIBRARY_PATH = '/storage/v1/object/public/media-public/'

/** What a tour's visa forms and passport sample may store (the database checks the same: migrations 0053, 0076). */
export const MEDIA_PUBLIC_URL = /^(https:\/\/[A-Za-z0-9.-]+\/storage\/v1\/object\/public\/media-public\/[^?#]+|\/kho-anh\/[A-Za-z0-9_-][A-Za-z0-9._/-]*)$/

/** Names our uploads give: ASCII, no "..", no hidden files. Anything else is not a Library file. */
export function isSafeStoragePath(path: string): boolean {
  return path.length <= 300 && path.split('/').every((part) => /^[A-Za-z0-9_-][A-Za-z0-9._-]*$/.test(part))
}

export const encodeStoragePath = (path: string) => path.split('/').map(encodeURIComponent).join('/')

/** "/kho-anh/a.webp" or its Supabase address → "a.webp"; null for anything else. */
export function libraryStoragePath(src: string | null | undefined): string | null {
  if (!src) return null
  const rest = src.startsWith(LIBRARY_PATH)
    ? src.slice(LIBRARY_PATH.length)
    : src.match(/^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/media-public\/([^?#]+)$/i)?.[1]
  if (!rest) return null
  try {
    const path = decodeURIComponent(rest)
    return isSafeStoragePath(path) ? path : null
  } catch {
    return null
  }
}
