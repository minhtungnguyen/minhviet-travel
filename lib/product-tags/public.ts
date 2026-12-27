import 'server-only'
import { cache } from 'react'
import { createClient } from '@supabase/supabase-js'
import { publicDataFetch } from '@/shared/cache/public-data'
import { isProductType, productTagKey, type ProductType, type PublicProductTag, type PublicProductTags } from './product-ref'

export type { PublicProductTag, PublicProductTags }

/**
 * Tags computed each night (product_popularity_tags, migrations/0070).
 * Cookie-less anon client like the showroom pages, so pages stay ISR.
 * Any error (table not there yet, no env) = no tags, never a broken page.
 */
export const getPublicProductTags = cache(async (): Promise<PublicProductTags> => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anonKey) return {}
  try {
    const client = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: publicDataFetch('product-tags') } })
    let query = client.from('product_popularity_tags' as never).select('product_type, product_key, tag, label').limit(500)
    const websiteId = process.env.DEFAULT_WEBSITE_ID?.trim()
    if (websiteId && /^[0-9a-f-]{36}$/i.test(websiteId)) query = query.eq('website_id', websiteId)
    const { data, error } = await query
    if (error || !data) return {}
    const out: PublicProductTags = {}
    for (const r of data as { product_type: string; product_key: string; tag: string; label: string }[]) {
      if (!isProductType(r.product_type)) continue
      if (r.tag !== 'most_booked' && r.tag !== 'most_interest' && r.tag !== 'most_viewed') continue
      out[productTagKey(r.product_type, r.product_key)] = { tag: r.tag, label: r.label }
    }
    return out
  } catch {
    return {}
  }
})

export async function getProductTag(type: ProductType, key: string): Promise<PublicProductTag | undefined> {
  return (await getPublicProductTags())[productTagKey(type, key)]
}
