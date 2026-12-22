import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { bodyImageMediaIds } from '@/lib/content/media-sizes'
import type { ArticleBlock } from '@/modules/content/schemas/content.schema'

export type EditorBodyMedia = Record<string, { url: string; width: number | null; height: number | null }>

export function publicMediaUrl(storagePath: string): string {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/media-public/${storagePath.split('/').map(encodeURIComponent).join('/')}`
}

/**
 * What an article editor (Tin tức, Ưu đãi) needs to show the photos already
 * in the article: the cover URL, and URL + pixel size of the body photos.
 */
export async function loadArticleEditorMedia(
  db: SupabaseClient,
  article: { body: ArticleBlock[]; featuredMediaId: string | null; coverImagePath: string | null },
): Promise<{ coverUrl: string | null; bodyMedia: EditorBodyMedia }> {
  const bodyIds = bodyImageMediaIds(article.body)
  const ids = [...new Set([...bodyIds, ...(article.featuredMediaId ? [article.featuredMediaId] : [])])]
  const media: EditorBodyMedia = {}
  if (ids.length) {
    const { data } = await db.from('media_assets').select('id, storage_path, width, height').in('id', ids)
    for (const m of (data ?? []) as { id: string; storage_path: string; width: number | null; height: number | null }[]) {
      media[m.id] = { url: publicMediaUrl(m.storage_path), width: m.width, height: m.height }
    }
  }
  return {
    coverUrl: article.featuredMediaId ? (media[article.featuredMediaId]?.url ?? null) : article.coverImagePath,
    bodyMedia: Object.fromEntries(bodyIds.filter((id) => media[id]).map((id) => [id, media[id]])),
  }
}
