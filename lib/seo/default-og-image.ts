import 'server-only'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { libraryStoragePath } from '@/lib/media/library-url'
import { readLibraryFile } from '@/lib/media/media-store'

const PUBLIC_DIR = path.join(process.cwd(), 'public')
const MAX_BYTES = 12 * 1024 * 1024

export const OG_SIZE = { width: 1200, height: 630 } as const

/**
 * Đọc ảnh chia sẻ mặc định do nhân viên chọn (Admin → Cài đặt → SEO).
 * Chỉ nhận đường dẫn trong /public hoặc link ảnh của Thư viện ảnh
 * (lib/media/library-url.ts), không tải link tùy ý (tránh SSRF). Ảnh luôn được cắt về
 * 1200×630 JPEG để Zalo/Facebook hiện đẹp dù ảnh gốc to hay nhỏ.
 * `size`: khổ khác khi cần (ảnh bìa trong thẻ bài, lib/brand-cover).
 * Trả null khi không có/không đọc được: nơi gọi sẽ dùng thẻ thương hiệu tự vẽ.
 */
export async function loadDefaultOgImage(src: string, size: { width: number; height: number } = OG_SIZE): Promise<Buffer | null> {
  if (!src) return null
  let raw: Buffer | null = null
  if (libraryStoragePath(src)) {
    raw = await readLibraryFile(src, MAX_BYTES)
  } else if (src.startsWith('/') && !src.startsWith('//')) {
    let rel: string
    try {
      rel = decodeURIComponent(src.split('?')[0])
    } catch {
      return null
    }
    const file = path.normalize(path.join(PUBLIC_DIR, rel))
    if (!file.startsWith(PUBLIC_DIR + path.sep)) return null
    raw = await readFile(file).catch(() => null)
  }
  if (!raw) return null
  try {
    return await sharp(raw).rotate().resize({ width: size.width, height: size.height, fit: 'cover', position: 'attention' }).jpeg({ quality: 82 }).toBuffer()
  } catch {
    return null
  }
}
