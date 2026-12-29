import type { SupabaseClient } from '@supabase/supabase-js'
import { publicMediaUrl } from '@/lib/content/admin-article-media'
import { sentPhotoPath } from '@/lib/brand-cover/cover'
import type { BrandCoverPhoto } from '@/lib/brand-cover/cover-content'

/** The photo sent for this article through Telegram, when the key is not one of the Kho ảnh bìa. */
export async function findSentPhoto(db: SupabaseClient, articleId: string, key: string): Promise<BrandCoverPhoto | null> {
  const { data } = await db.from('media_assets').select('storage_path, credit').eq('storage_path', sentPhotoPath(articleId, key)).is('deleted_at', null).maybeSingle()
  const row = data as { storage_path: string; credit: string | null } | null
  return row ? { src: publicMediaUrl(row.storage_path), alt: '', place: '', credit: row.credit ?? undefined } : null
}
