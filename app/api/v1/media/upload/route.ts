import type { NextRequest } from 'next/server'
import { withRoute } from '@/shared/http/handle-route'
import { ok } from '@/shared/http/response'
import { AppError } from '@/shared/errors/app-error'
import { requirePermission } from '@/shared/auth/guards'
import { resolveActor } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { mediaUploadQuerySchema } from '@/modules/media/schemas/media.schema'
import { MediaService } from '@/modules/media/application/media.service'
import { SupabaseMediaRepository } from '@/modules/media/infrastructure/media.repository'
import { safeFileName } from '@/lib/media/file-name'
import { deletePublicFile, publicMediaUrl, storePublicFile, storesOnR2 } from '@/lib/media/media-store'

/** Same as the media-public bucket and Nginx (client_max_body_size 25m). */
const MAX_BYTES = 25 * 1024 * 1024

/** Where the browser must send a public file: here ("r2") or straight to Supabase, as before. */
export const GET = withRoute(async (_req, requestId) => {
  requirePermission(await resolveActor(), 'media.asset.upload')
  return ok({ store: storesOnR2() ? 'r2' : 'supabase' }, requestId)
})

/**
 * A public file for the Media Library: the body is the file itself, its
 * details are in the query. Saved to R2, then listed in media_assets.
 */
export const POST = withRoute(async (req: NextRequest, requestId) => {
  const actor = await resolveActor()
  requirePermission(actor, 'media.asset.upload')
  if (!storesOnR2()) throw new AppError('CONFLICT', 'Kho ảnh vừa đổi cài đặt. Hãy tải lại trang rồi thử lại.')
  const parsed = mediaUploadQuerySchema.safeParse(Object.fromEntries(req.nextUrl.searchParams))
  if (!parsed.success) throw AppError.validation('Thông tin tệp không hợp lệ', { issues: parsed.error.issues })
  if (Number(req.headers.get('content-length') ?? 0) > MAX_BYTES) throw AppError.validation('Tệp vượt quá 25MB.')
  const bytes = new Uint8Array(await req.arrayBuffer())
  if (!bytes.byteLength) throw AppError.validation('Tệp trống.')
  if (bytes.byteLength > MAX_BYTES) throw AppError.validation('Tệp vượt quá 25MB.')

  const { filename, ...details } = parsed.data
  const mimeType = (req.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase() || 'application/octet-stream'
  const storagePath = `${crypto.randomUUID()}-${safeFileName(filename)}`
  try {
    await storePublicFile(storagePath, bytes, mimeType)
  } catch (error) {
    console.error(`[${requestId}] R2 upload failed:`, error instanceof Error ? error.message : error)
    throw new AppError('INTERNAL_ERROR', 'Kho ảnh chưa nhận được tệp. Hãy thử lại sau ít phút.')
  }

  const client = await getServerSupabaseClient()
  const service = new MediaService(new SupabaseMediaRepository(client), client, recordAuditLog)
  try {
    const asset = await service.createAsset(
      actor,
      { ...details, originalFilename: filename, storagePath, visibility: 'PUBLIC', mimeType, fileSizeBytes: bytes.byteLength },
      requestId,
    )
    return ok({ id: asset.id, url: publicMediaUrl(storagePath) }, requestId)
  } catch (error) {
    // Not in the Library: do not leave a file nobody can find.
    await deletePublicFile(storagePath).catch(() => undefined)
    throw error
  }
})
