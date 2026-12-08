'use server'

import { hasPermission, resolveActor } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { sanitizeMediaSearch } from '@/lib/media-library/pagination'

export type MediaImageOption = { id: string; url: string; alt: string; name: string; width: number | null; height: number | null }

export type MediaImagePage = { items: MediaImageOption[]; total: number }

/** How many images the picker loads per "Tải thêm ảnh". */
const MEDIA_PICKER_PAGE_SIZE = 60

/**
 * PUBLIC images of the Media Library for the shared image picker
 * (components/admin/content-editor/media-picker.tsx), newest first, one page
 * at a time. `total` is how many images match, so the picker can offer
 * "Tải thêm" until every image has been shown (it used to stop at 60).
 */
export async function listMediaImagesAction(search?: string, offset = 0): Promise<MediaImagePage> {
  const actor = await resolveActor()
  if (!hasPermission(actor, 'media.asset.read')) return { items: [], total: 0 }
  const db = await getServerSupabaseClient()
  const from = Math.max(0, Math.floor(offset))
  let query = db
    .from('media_assets')
    .select('id, storage_path, alt_text, original_filename, width, height', { count: 'exact' })
    .eq('visibility', 'PUBLIC')
    .like('mime_type', 'image/%')
    .is('deleted_at', null)
  const term = sanitizeMediaSearch(search)
  if (term) query = query.or(`original_filename.ilike.%${term}%,alt_text.ilike.%${term}%`)
  const { data, error, count } = await query
    .order('created_at', { ascending: false })
    .order('id', { ascending: true })
    .range(from, from + MEDIA_PICKER_PAGE_SIZE - 1)
  if (error || !data) return { items: [], total: 0 }
  const base = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/media-public/`
  return {
    total: count ?? data.length,
    items: data.map((m) => ({
      id: m.id,
      url: base + String(m.storage_path).split('/').map(encodeURIComponent).join('/'),
      alt: m.alt_text ?? '',
      name: m.original_filename,
      width: m.width ?? null,
      height: m.height ?? null,
    })),
  }
}
