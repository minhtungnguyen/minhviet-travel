import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getShowroomCatalog } from '@/lib/showroom/catalog-repository'
import { productPath, productTagKey, type ProductOption, type ProductType } from './product-ref'

export type { ProductOption }

/**
 * Every product that can carry a tag: tour ghép (both markets), khách sạn,
 * du thuyền (published, from the DB) and vé vui chơi (CMS catalog).
 * Read with the given client; errors = that group is simply missing.
 */
export async function listProductOptions(client: SupabaseClient, websiteId: string): Promise<ProductOption[]> {
  const out: ProductOption[] = []
  const [tours, showroom, parks] = await Promise.all([
    client.from('group_tours').select('slug, name, market').eq('website_id', websiteId).eq('status', 'PUBLISHED').is('deleted_at', null).order('name').limit(1000),
    client.from('showroom_items').select('slug, name, kind').eq('website_id', websiteId).eq('status', 'PUBLISHED').order('name').limit(1000),
    getShowroomCatalog('ve-vui-choi').catch(() => null),
  ])
  for (const t of (tours.data ?? []) as { slug: string; name: string; market: string }[]) {
    const type: ProductType = t.market === 'INTERNATIONAL' ? 'group_tour_international' : 'group_tour_domestic'
    out.push({ type, key: t.slug, name: t.name, path: productPath({ type, key: t.slug }) })
  }
  for (const s of (showroom.data ?? []) as { slug: string; name: string; kind: string }[]) {
    const type: ProductType = s.kind === 'HOTEL' ? 'hotel' : 'cruise'
    out.push({ type, key: s.slug, name: s.name, path: productPath({ type, key: s.slug }) })
  }
  for (const p of parks?.products ?? []) {
    out.push({ type: 'park', key: p.slug, name: p.title, path: productPath({ type: 'park', key: p.slug }, p.destinationSlug) })
  }
  return out
}

export const optionIndex = (options: ProductOption[]) => new Map(options.map((o) => [productTagKey(o.type, o.key), o]))
