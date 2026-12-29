import type { SupabaseClient } from '@supabase/supabase-js'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { getSiteInfo } from '@/lib/site-info/get-site-info'
import { BRAND_COVER_CMS_KEY, type BrandCoverContent } from '@/lib/brand-cover/cover-content'
import { BAN_TIN, coverDate, findPhotoByKey, parseCoverFile } from '@/lib/brand-cover/cover'
import { renderBrandCover } from '@/lib/brand-cover/render'
import { findRemovedPhoto } from '@/lib/brand-cover/removed-photo'
import { findSentPhoto } from '@/lib/brand-cover/sent-photo'

/**
 * GET /anh-bia/<article id>/<ban-tin | photo key>[-the][-<version>].jpg — the brand cover of
 * one Tin tức article, drawn from its current title and category
 * (lib/brand-cover). Not a stored file: editing the title updates it.
 * Drafts are drawn too (the editor previews them); the article id is a
 * random uuid and only the title, category and date are shown.
 */

export const runtime = 'nodejs'

type Row = { title: string; updated_at: string; published_at: string | null; created_at: string; deleted_at: string | null; primary_category_id: string | null }

// Small in-memory cache: list pages show many covers; one draw ≈ 100–200 ms.
const CACHE_MAX = 300
const cache = new Map<string, Buffer>()
function remember(key: string, jpeg: Buffer) {
  cache.set(key, jpeg)
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value as string)
}

export async function GET(_req: Request, ctx: { params: Promise<{ articleId: string; file: string }> }) {
  const { articleId, file } = await ctx.params
  const parsed = parseCoverFile(articleId, file)
  if (!parsed) return new Response('Not found', { status: 404 })

  const db = getAdminSupabaseClient() as unknown as SupabaseClient
  const { data } = await db
    .from('content_articles')
    .select('title, updated_at, published_at, created_at, deleted_at, primary_category_id')
    .eq('id', parsed.articleId)
    .maybeSingle()
  const row = data as Row | null
  if (!row || row.deleted_at) return new Response('Not found', { status: 404 })
  const { data: cat } = row.primary_category_id ? await db.from('content_categories').select('name').eq('id', row.primary_category_id).maybeSingle() : { data: null }
  const categoryName = (cat as { name: string } | null)?.name ?? 'Tin tức'

  const [content, site] = await Promise.all([getCmsPageContent(BRAND_COVER_CMS_KEY) as unknown as Promise<BrandCoverContent>, getSiteInfo()])
  const photo =
    parsed.photo === BAN_TIN
      ? null
      : (findPhotoByKey(content.photos, parsed.photo) ?? (await findSentPhoto(db, parsed.articleId, parsed.photo)) ?? (await findRemovedPhoto(db, parsed.photo)))
  const key = [parsed.articleId, parsed.photo, parsed.card ? 'the' : '', row.updated_at, categoryName, photo?.src ?? '', photo?.credit ?? '', content.settings.newsLabel, content.settings.footerLeft, site.hotline.display].join('|')
  let jpeg = cache.get(key)
  if (!jpeg) {
    jpeg = await renderBrandCover({
      title: row.title,
      category: categoryName,
      newsLabel: content.settings.newsLabel,
      date: coverDate(row.published_at ?? row.created_at),
      footerLeft: content.settings.footerLeft || site.websiteDisplay,
      hotline: site.hotline.display,
      photoSrc: photo?.src ?? null,
      credit: photo?.credit || undefined,
      card: parsed.card,
    })
    remember(key, jpeg)
  }
  return new Response(new Uint8Array(jpeg), {
    headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=600, s-maxage=600' },
  })
}
