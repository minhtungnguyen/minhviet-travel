import 'server-only'
import sharp from 'sharp'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'
import { storePublicFile, storesOnR2 } from '@/lib/media/media-store'
import { PHOTO_PRESETS, pickEncoding } from '@/lib/media/compress-image'

/**
 * Server-side twin of lib/media/compress-image.ts, for photos that do not
 * come from an Admin browser: upright, at most 1600 px, about 300 KB, WebP.
 * Location and camera data are left out.
 */
export type LightPhoto = { data: Buffer; size: number; width: number; height: number; type: 'image/webp' }

export async function lightPhoto(raw: Buffer): Promise<LightPhoto | null> {
  try {
    return await pickEncoding<LightPhoto>(PHOTO_PRESETS.normal, async (side, quality) => {
      const { data, info } = await sharp(raw)
        .rotate()
        .resize({ width: side, height: side, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: Math.round(quality * 100) })
        .toBuffer({ resolveWithObject: true })
      return { data, size: data.length, width: info.width, height: info.height, type: 'image/webp' }
    })
  } catch {
    return null
  }
}

/** Puts a file in the public Library store (R2 or Supabase, lib/media/media-store.ts). A stored file never changes, so the same path is the same photo. */
export async function storeLibraryPhoto(storagePath: string, photo: LightPhoto): Promise<void> {
  if (storesOnR2()) return storePublicFile(storagePath, photo.data, photo.type)
  const { error } = await (getAdminSupabaseClient() as unknown as SupabaseClient).storage
    .from('media-public')
    .upload(storagePath, photo.data, { contentType: photo.type, cacheControl: '31536000', upsert: true })
  if (error) throw new Error(`Không lưu được ảnh: ${error.message}`)
}
