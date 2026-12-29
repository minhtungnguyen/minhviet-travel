import sharp from 'sharp'
import { NextResponse, type NextRequest } from 'next/server'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { CHANNEL_SPECS, isShareChannel, slugifyCampaign } from '@/lib/share-kit/share-kit'
import { libraryStoragePath } from '@/lib/media/library-url'
import { openPublicFile } from '@/lib/media/media-store'
import { resolveShareImageUrl } from '@/lib/share-kit/image-source'

export const dynamic = 'force-dynamic'

const MAX_BYTES = 15 * 1024 * 1024

/**
 * GET /admin/chia-se/anh?src=<ảnh bìa>&kenh=facebook|zalo|tiktok&ten=<tên file>
 * Downloads the content's cover image and returns a JPEG cut to the
 * channel's size (CHANNEL_SPECS), ready to upload by hand. Staff only.
 */
export async function GET(request: NextRequest) {
  const actor = await resolveActor()
  if (!hasPermission(actor, 'share_kit.create') && !hasPermission(actor, 'share_kit.approve')) {
    return NextResponse.json({ error: 'Không có quyền' }, { status: 403 })
  }
  const params = request.nextUrl.searchParams
  const channel = params.get('kenh')
  if (!isShareChannel(channel)) return NextResponse.json({ error: 'Kênh không hợp lệ' }, { status: 400 })
  const src = params.get('src') ?? ''
  const source = resolveShareImageUrl(src, request.nextUrl.origin)
  if (!source) return NextResponse.json({ error: 'Ảnh không thuộc website' }, { status: 400 })

  const storagePath = libraryStoragePath(src)
  let input: Buffer
  try {
    const res = storagePath ? await openPublicFile(storagePath) : await fetch(source, { redirect: 'error', signal: AbortSignal.timeout(10_000), cache: 'no-store' })
    if (!res?.ok || !(res.headers.get('content-type') ?? '').startsWith('image/')) throw new Error(`HTTP ${res?.status}`)
    if (Number(res.headers.get('content-length') ?? 0) > MAX_BYTES) throw new Error('too large')
    input = Buffer.from(await res.arrayBuffer())
    if (input.byteLength > MAX_BYTES) throw new Error('too large')
  } catch {
    return NextResponse.json({ error: 'Không tải được ảnh gốc' }, { status: 502 })
  }

  const { width, height } = CHANNEL_SPECS[channel].image
  try {
    const jpeg = await sharp(input, { limitInputPixels: 80_000_000 })
      .rotate()
      .resize(width, height, { fit: 'cover', position: 'attention' })
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 86, mozjpeg: true })
      .toBuffer()
    const name = `${slugifyCampaign(params.get('ten') ?? '') || 'minh-viet'}-${channel}-${width}x${height}.jpg`
    return new NextResponse(new Uint8Array(jpeg), {
      headers: {
        'content-type': 'image/jpeg',
        'content-disposition': `attachment; filename="${name}"`,
        'cache-control': 'private, no-store',
      },
    })
  } catch {
    return NextResponse.json({ error: 'Ảnh gốc không đọc được' }, { status: 422 })
  }
}
