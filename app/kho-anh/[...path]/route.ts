import { isSafeStoragePath } from '@/lib/media/library-url'
import { openPublicFile } from '@/lib/media/media-store'

export const dynamic = 'force-dynamic'

/** Shown in the browser. Any other type is only offered as a download: a page or script must never run on our own domain. An SVG can hold a script; `<img>` still shows it. */
const INLINE = /^(image\/(jpeg|png|webp|avif|gif)|application\/pdf|(video|audio)\/[a-z0-9.+-]+)$/
const DOWNLOAD = /^(image\/svg\+xml|application\/(msword|zip|vnd\.[a-z0-9.+-]+)|text\/(plain|csv))$/

const missing = () => new Response('Không tìm thấy tệp', { status: 404, headers: { 'cache-control': 'public, max-age=60', 'content-type': 'text/plain; charset=utf-8' } })

/**
 * GET /kho-anh/<path>: a public Media Library file, from R2 or (not copied
 * yet, or R2 down) from Supabase. A stored file never changes, a new upload
 * gets a new name, so browsers may keep it for a year.
 */
export async function GET(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const storagePath = (await params).path.join('/')
  if (!isSafeStoragePath(storagePath)) return missing()

  const ask: Record<string, string> = {}
  for (const name of ['range', 'if-none-match']) {
    const value = request.headers.get(name)
    if (value) ask[name] = value
  }

  let file: Response | null
  try {
    file = await openPublicFile(storagePath, ask)
  } catch (error) {
    console.error('[kho-anh]', error instanceof Error ? error.message : error)
    return new Response('Kho ảnh tạm thời không trả lời', { status: 502, headers: { 'cache-control': 'no-store', 'content-type': 'text/plain; charset=utf-8' } })
  }
  if (!file) return missing()

  const headers = new Headers({ 'cache-control': 'public, max-age=31536000, immutable' })
  // fetch() has already unzipped the body, so its size and ranges no longer match what was sent.
  const asSent = !file.headers.get('content-encoding')
  for (const name of ['etag', 'last-modified', ...(asSent ? ['content-length', 'content-range', 'accept-ranges'] : [])]) {
    const value = file.headers.get(name)
    if (value) headers.set(name, value)
  }
  if (file.status !== 304) {
    const type = (file.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase()
    const inline = INLINE.test(type)
    headers.set('content-type', inline || DOWNLOAD.test(type) ? type : 'application/octet-stream')
    if (!inline) headers.set('content-disposition', 'attachment')
  }
  return new Response(file.status === 304 ? null : file.body, { status: file.status, headers })
}
