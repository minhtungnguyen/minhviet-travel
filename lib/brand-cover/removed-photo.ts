import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { CMS_PAGE_LOCALE, cmsWebsiteId } from '@/lib/cms/page-content'
import { BRAND_COVER_CMS_KEY, type BrandCoverPhoto } from '@/lib/brand-cover/cover-content'
import { findPhotoByKey } from '@/lib/brand-cover/cover'

/**
 * A photo taken out of the Kho ảnh bìa after an article got it (28/12/2026:
 * six photos left the list and six articles lost their cover photo). Taking
 * it out means "do not pick it any more"; articles that already have it keep
 * it, found in the earlier published versions of the CMS page. To remove it
 * everywhere, delete the file from the Thư viện ảnh.
 */
const photosSchema = z.array(z.object({ src: z.string().min(1), alt: z.string().catch(''), place: z.string().catch(''), credit: z.string().optional().catch(undefined) }))

type Row = { cms_page_versions: { version_number: number; published_at: string | null; cms_sections: { section_key: string; cms_blocks: { config: unknown }[] }[] }[] }

export async function findRemovedPhoto(db: SupabaseClient, key: string): Promise<BrandCoverPhoto | null> {
  const { data, error } = await db
    .from('cms_pages')
    .select('cms_page_versions(version_number, published_at, cms_sections(section_key, cms_blocks(config)))')
    .eq('website_id', cmsWebsiteId())
    .eq('locale', CMS_PAGE_LOCALE)
    .eq('slug', BRAND_COVER_CMS_KEY)
    .is('deleted_at', null)
    .maybeSingle()
  if (error) console.error('[anh-bia] Không đọc được các bản cũ của Kho ảnh bìa.', error)
  const versions = ((data as unknown as Row | null)?.cms_page_versions ?? []).filter((v) => v.published_at).sort((a, b) => b.version_number - a.version_number)
  for (const version of versions) {
    for (const section of version.cms_sections.filter((s) => s.section_key === 'photos')) {
      for (const block of section.cms_blocks) {
        const photos = photosSchema.safeParse(block.config)
        const photo = photos.success ? findPhotoByKey(photos.data, key) : null
        if (photo) return photo
      }
    }
  }
  return null
}
