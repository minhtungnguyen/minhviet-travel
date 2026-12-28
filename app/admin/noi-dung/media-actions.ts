'use server'

import { hasPermission, resolveActor } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { sanitizeMediaSearch } from '@/lib/media-library/pagination'
import { ONE_ARTICLE_LICENSE } from '@/lib/ai-marketing/telegram/photo-card'

export type MediaImageOption = { id: string; url: string; alt: string; name: string; width: number | null; height: number | null }

export type MediaImagePage = { items: MediaImageOption[]; total: number }

type ImageRow = { id: string; storage_path: string; alt_text: string | null; original_filename: string; width: number | null; height: number | null }

function toImageOption(m: ImageRow): MediaImageOption {
  const base = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/media-public/`
  return {
    id: m.id,
    url: base + String(m.storage_path).split('/').map(encodeURIComponent).join('/'),
    alt: m.alt_text ?? '',
    name: m.original_filename,
    width: m.width ?? null,
    height: m.height ?? null,
  }
}

/** How many images the picker loads per "Tải thêm ảnh". */
const MEDIA_PICKER_PAGE_SIZE = 60

/**
 * PUBLIC images of the Media Library for the shared image picker
 * (components/admin/content-editor/media-picker.tsx), newest first, one page
 * at a time. `total` is how many images match, so the picker can offer
 * "Tải thêm" until every image has been shown (it used to stop at 60).
 *
 * `sizeBytes` keeps only files of exactly that size: the candidates the
 * browser compares byte by byte before uploading, so the same photo is not
 * stored twice (media-picker.tsx, uploadImageOnce).
 */
export async function listMediaImagesAction(search?: string, offset = 0, sizeBytes?: number): Promise<MediaImagePage> {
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
    // Taken from the web for one article only (copyright): not offered for others.
    .or(`license_status.is.null,license_status.neq.${ONE_ARTICLE_LICENSE}`)
  const term = sanitizeMediaSearch(search)
  if (term) query = query.or(`original_filename.ilike.%${term}%,alt_text.ilike.%${term}%`)
  if (sizeBytes !== undefined) query = query.eq('file_size_bytes', Math.max(0, Math.floor(sizeBytes)))
  const { data, error, count } = await query
    .order('created_at', { ascending: false })
    .order('id', { ascending: true })
    .range(from, from + MEDIA_PICKER_PAGE_SIZE - 1)
  if (error || !data) return { items: [], total: 0 }
  return { total: count ?? data.length, items: data.map(toImageOption) }
}

export type MediaDocumentOption = { id: string; url: string; name: string; mime: string; sizeBytes: number }

const DOCUMENT_MIME = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]

/**
 * PUBLIC PDF / Word files of the Media Library, ≤ 10 MB, newest first: the
 * "form khai báo" picker of a tour ghép (bước C, migration 0053).
 */
export async function listMediaDocumentsAction(search?: string): Promise<MediaDocumentOption[]> {
  const actor = await resolveActor()
  if (!hasPermission(actor, 'media.asset.read')) return []
  const db = await getServerSupabaseClient()
  let query = db
    .from('media_assets')
    .select('id, storage_path, original_filename, mime_type, file_size_bytes')
    .eq('visibility', 'PUBLIC')
    .in('mime_type', DOCUMENT_MIME)
    .lte('file_size_bytes', 10 * 1024 * 1024)
    .is('deleted_at', null)
  const term = sanitizeMediaSearch(search)
  if (term) query = query.ilike('original_filename', `%${term}%`)
  const { data, error } = await query.order('created_at', { ascending: false }).limit(60)
  if (error || !data) return []
  const base = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/media-public/`
  return data.map((m) => ({
    id: m.id,
    url: base + String(m.storage_path).split('/').map(encodeURIComponent).join('/'),
    name: m.original_filename,
    mime: m.mime_type,
    sizeBytes: Number(m.file_size_bytes),
  }))
}
