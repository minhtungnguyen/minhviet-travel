import 'server-only'
import type { DriveFile } from '@/lib/google-sheets/drive-link'

/** Photos are taken out of a heavy Word file later, so more than the upload limit may come in. */
const MAX_BYTES = 60 * 1024 * 1024
const TIMEOUT_MS = 60_000
const EXPORT = { document: 'docx', spreadsheets: 'xlsx', presentation: 'pptx' } as const
const GONE = 'Không tải được file này từ Google Drive. Nhà cung cấp có thể đã xóa file hoặc tắt chia sẻ bằng link: bấm "File chương trình" để xem, rồi hỏi lại họ.'

export type DownloadedFile = { name: string; mime: string; data: Buffer }

/** "attachment; filename="a.docx"; filename*=UTF-8''T%E1%BA%BFt.docx" → "Tết.docx" */
export function fileNameOf(disposition: string | null): string | undefined {
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(disposition ?? '')?.[1]
  let name = /filename="([^"]+)"/i.exec(disposition ?? '')?.[1]
  // Drive writes Vietnamese as raw UTF-8 bytes, which fetch hands over one letter per byte.
  if (name && !/[^\u0000-\u00ff]/.test(name)) {
    const utf8 = Buffer.from(name, 'latin1').toString('utf8')
    if (!utf8.includes('\ufffd')) name = utf8
  }
  if (encoded) {
    try {
      name = decodeURIComponent(encoded.trim())
    } catch {
      // Keep the plain name.
    }
  }
  return name?.normalize('NFC').replace(/[\\/\u0000-\u001f]/g, ' ').trim().slice(-200) || undefined
}

/**
 * One file shared by link, without signing in. The address is built here from
 * the file id, so a link in a supplier's sheet can never point the server elsewhere.
 */
export async function downloadDriveFile(file: DriveFile): Promise<DownloadedFile> {
  const stored = await get(`https://drive.usercontent.google.com/download?id=${file.id}&export=download&confirm=t`)
  if (stored) return stored
  // Written in Google Docs itself: there is no stored file, Google makes a Word copy.
  const made = file.type === 'file' ? null : await get(`https://docs.google.com/${file.type}/d/${file.id}/export?format=${EXPORT[file.type]}`)
  if (made) return made
  throw new Error(GONE)
}

/** null = no file there: removed, private, or made in Google Docs. */
async function get(url: string): Promise<DownloadedFile | null> {
  let res: Response
  try {
    res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT_MS) })
  } catch {
    throw new Error('Không kết nối được Google Drive. Thử lại sau ít phút.')
  }
  const name = fileNameOf(res.headers.get('content-disposition'))
  // Google answers with a web page (sign in, not found, too many downloads) when it has no file to give.
  if (!res.ok || !res.body || !name) {
    await res.body?.cancel().catch(() => undefined)
    if (res.status === 429 || res.status >= 500) throw new Error('Google Drive đang bận. Thử lại sau ít phút.')
    return null
  }
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
      size += chunk.length
      if (size > MAX_BYTES) break
      chunks.push(chunk)
    }
  } catch {
    throw new Error('Tải file từ Google Drive bị ngắt giữa chừng. Thử lại sau ít phút.')
  }
  if (size > MAX_BYTES) throw new Error('File nặng hơn 60 MB. Tải file về, bớt ảnh rồi đưa vào trang Nhập bằng AI.')
  return { name, mime: res.headers.get('content-type')?.split(';')[0] ?? 'application/octet-stream', data: Buffer.concat(chunks) }
}
