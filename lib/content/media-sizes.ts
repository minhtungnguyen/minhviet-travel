import type { SupabaseClient } from '@supabase/supabase-js'

export type MediaSizes = Record<string, { width: number; height: number }>

/**
 * Pixel size of public Media Library photos (media_assets.width/height,
 * filled at upload). Lets an article know portrait from landscape before
 * the photos load. Best effort: any error just means "unknown", and the
 * page then measures the photos in the browser.
 */
export async function loadPublicMediaSizes(db: SupabaseClient, ids: (string | null | undefined)[]): Promise<MediaSizes> {
  const unique = [...new Set(ids.filter((id): id is string => Boolean(id)))]
  if (!unique.length) return {}
  try {
    const { data, error } = await db.from('media_assets').select('id, width, height').in('id', unique).eq('visibility', 'PUBLIC').is('deleted_at', null)
    if (error) return {}
    const sizes: MediaSizes = {}
    for (const row of (data ?? []) as { id: string; width: number | null; height: number | null }[]) {
      if (row.width && row.height) sizes[row.id] = { width: row.width, height: row.height }
    }
    return sizes
  } catch {
    return {}
  }
}

/** Media Library ids of the photos in an article body (image + gallery blocks). */
export function bodyImageMediaIds(body: { type: string; mediaId?: string; images?: { mediaId?: string }[] }[]): string[] {
  return body.flatMap((block) =>
    block.type === 'image' && block.mediaId ? [block.mediaId] : block.type === 'gallery' ? (block.images ?? []).flatMap((image) => (image.mediaId ? [image.mediaId] : [])) : [],
  )
}
