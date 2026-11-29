import 'server-only'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { getContentService } from '@/lib/content/get-content-service'
import { DEAL_CATEGORY_SLUG } from '@/lib/deals/deal-config'
import { dealLandingSchema, dealSchema, type Deal, type DealLanding } from '@/modules/content/schemas/deal.schema'
import type { ContentLifecycleStatus } from '@/modules/content/domain/types'

export type AdminDealRow = {
  id: string
  slug: string
  title: string
  status: ContentLifecycleStatus
  isFeatured: boolean
  updatedAt: string
  deal: Deal | null
}

export type MediaOption = { id: string; url: string; alt: string }

/**
 * Everything Admin → Ưu đãi needs, read as the signed-in user (RLS).
 * `schemaReady` is false when migration 0023 is not applied yet, so the
 * page can say so instead of failing.
 */
export async function loadDealAdmin() {
  const actor = await resolveActor()
  const supabase = await getServerSupabaseClient()
  const db = supabase as unknown as import('@supabase/supabase-js').SupabaseClient
  const can = {
    read: hasPermission(actor, 'content.article.read'),
    create: hasPermission(actor, 'content.article.create'),
    update: hasPermission(actor, 'content.article.update'),
    publish: hasPermission(actor, 'content.article.publish'),
    delete: hasPermission(actor, 'content.article.delete'),
    taxonomy: hasPermission(actor, 'content.taxonomy.manage'),
  }

  const { data: websites } = await db.from('websites').select('id, name, domain').is('deleted_at', null).order('created_at')
  const website = (websites ?? []).find((w) => /minhviettravel/i.test(String(w.domain ?? ''))) ?? websites?.[0] ?? null

  let category: { id: string; landing: DealLanding | null } | null = null
  let schemaReady = true
  if (website) {
    const { data, error } = await db
      .from('content_categories')
      .select('id, landing')
      .eq('website_id', website.id)
      .eq('locale', 'vi')
      .ilike('slug', DEAL_CATEGORY_SLUG)
      .is('deleted_at', null)
      .maybeSingle()
    if (error) schemaReady = false
    else if (data) {
      const parsed = dealLandingSchema.safeParse((data as { landing: unknown }).landing)
      category = { id: (data as { id: string }).id, landing: parsed.success ? parsed.data : null }
    }
  }

  return { actor, db, can, website: website as { id: string; name: string } | null, category, schemaReady }
}

export async function listAdminDeals(db: import('@supabase/supabase-js').SupabaseClient, categoryId: string): Promise<AdminDealRow[]> {
  const { data, error } = await db
    .from('content_articles')
    .select('id, slug, title, status, is_featured, updated_at, deal')
    .eq('primary_category_id', categoryId)
    .is('deleted_at', null)
    .order('updated_at', { ascending: false })
    .limit(300)
  if (error) throw error
  return (data ?? []).map((r: Record<string, unknown>) => {
    const deal = dealSchema.safeParse(r.deal)
    return {
      id: r.id as string,
      slug: r.slug as string,
      title: r.title as string,
      status: r.status as ContentLifecycleStatus,
      isFeatured: Boolean(r.is_featured),
      updatedAt: r.updated_at as string,
      deal: deal.success ? deal.data : null,
    }
  })
}

export async function loadAdminDeal(id: string) {
  const service = await getContentService()
  const ctx = await loadDealAdmin()
  const article = await service.getArticle(ctx.actor, id)
  const { data } = await ctx.db.from('content_articles').select('deal').eq('id', id).maybeSingle()
  const deal = dealSchema.safeParse((data as { deal?: unknown } | null)?.deal)
  return { ...ctx, article, deal: deal.success ? deal.data : null }
}

/** Recent PUBLIC images of the Media Library, for the cover picker. */
export async function listMediaOptions(db: import('@supabase/supabase-js').SupabaseClient): Promise<MediaOption[]> {
  const { data, error } = await db
    .from('media_assets')
    .select('id, storage_path, alt_text, original_filename')
    .eq('visibility', 'PUBLIC')
    .like('mime_type', 'image/%')
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
    .limit(48)
  if (error || !data) return []
  const base = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/media-public/`
  return data.map((m: Record<string, unknown>) => ({
    id: m.id as string,
    url: base + String(m.storage_path).split('/').map(encodeURIComponent).join('/'),
    alt: (m.alt_text as string | null) ?? (m.original_filename as string),
  }))
}
