'use server'

import { hasPermission, resolveActor } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'

export type MediaImageOption = { id: string; url: string; alt: string; name: string; width: number | null; height: number | null }

/**
 * PUBLIC images of the Media Library for the shared image picker
 * (components/admin/content-editor/media-picker.tsx), newest first.
 */
export async function listMediaImagesAction(search?: string): Promise<MediaImageOption[]> {
  const actor = await resolveActor()
  if (!hasPermission(actor, 'media.asset.read')) return []
  const db = await getServerSupabaseClient()
  let query = db
    .from('media_assets')
    .select('id, storage_path, alt_text, original_filename, width, height')
    .eq('visibility', 'PUBLIC')
    .like('mime_type', 'image/%')
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .limit(60)
  const term = search?.trim()
  if (term) query = query.or(`original_filename.ilike.%${term.replace(/[%,()]/g, ' ')}%,alt_text.ilike.%${term.replace(/[%,()]/g, ' ')}%`)
  const { data, error } = await query
  if (error || !data) return []
  const base = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/media-public/`
  return data.map((m) => ({
    id: m.id,
    url: base + String(m.storage_path).split('/').map(encodeURIComponent).join('/'),
    alt: m.alt_text ?? '',
    name: m.original_filename,
    width: m.width ?? null,
    height: m.height ?? null,
  }))
}
