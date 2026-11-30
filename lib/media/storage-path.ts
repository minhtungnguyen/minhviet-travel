/**
 * Builds a Supabase Storage object key for an uploaded file.
 * Storage rejects keys with non-ASCII characters ("Invalid key"), so
 * Vietnamese file names such as "ảnh Hạ Long.jpg" are folded to ASCII
 * ("anh-ha-long.jpg"). The original name is kept in media_assets.
 */
export function buildStoragePath(fileName: string, id: string = crypto.randomUUID()): string {
  const dot = fileName.lastIndexOf('.')
  const base = dot > 0 ? fileName.slice(0, dot) : fileName
  const ext = dot > 0 ? fileName.slice(dot + 1) : ''
  const clean = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
  const safeBase = clean(base).slice(0, 80) || 'file'
  const safeExt = clean(ext).slice(0, 10)
  return safeExt ? `${id}-${safeBase}.${safeExt}` : `${id}-${safeBase}`
}
