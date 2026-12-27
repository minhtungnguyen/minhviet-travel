import 'server-only'
import { cache } from 'react'
import { createClient } from '@supabase/supabase-js'
import { publicDataFetch } from '@/shared/cache/public-data'
import { MAIN_SITE_WEBSITE_ID } from '@/lib/faq/faq-pages'
import { visaCatalog, visaSupportServices, type VisaCatalogCountry, type VisaSupportService } from '@/lib/visa/visa-catalog'
import {
  VISA_CATALOG_COLUMNS,
  parseVisaCatalogRow,
  rowToCountry,
  rowToSupportService,
  type VisaCatalogRow,
} from '@/lib/visa/visa-catalog-schema'

export type PublicVisaCatalog = {
  countries: VisaCatalogCountry[]
  supportServices: VisaSupportService[]
  source: { countries: 'cms' | 'code'; supportServices: 'cms' | 'code' }
}

/**
 * The one seam /visa reads its catalogue from. Rows come from
 * `visa_catalog_entries` (Admin → Danh mục visa). Each list falls back to
 * the copy in lib/visa/visa-catalog.ts on its own when the CMS has no
 * active rows for it, the table is not on this database yet, or env vars
 * are missing (local dev, branch previews), so the page is never empty.
 *
 * Cookie-less anon client: the page stays ISR, and RLS only returns
 * ACTIVE rows to anon. The table is not in database.types.ts yet (that
 * file is generated from the live schema), so rows go through Zod.
 */
export const getPublicVisaCatalog = cache(async (): Promise<PublicVisaCatalog> => {
  const rows = await readActiveRows()
  const countries = rows.map(rowToCountry).filter((c): c is VisaCatalogCountry => c !== null)
  const supportServices = rows.map(rowToSupportService).filter((s): s is VisaSupportService => s !== null)
  return {
    countries: countries.length > 0 ? countries : visaCatalog,
    supportServices: supportServices.length > 0 ? supportServices : visaSupportServices,
    source: { countries: countries.length > 0 ? 'cms' : 'code', supportServices: supportServices.length > 0 ? 'cms' : 'code' },
  }
})

async function readActiveRows(): Promise<VisaCatalogRow[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anonKey) return []

  try {
    const client = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: publicDataFetch('visa') } })
    const { data, error } = await client
      .from('visa_catalog_entries')
      .select(VISA_CATALOG_COLUMNS)
      .eq('website_id', MAIN_SITE_WEBSITE_ID)
      .eq('status', 'ACTIVE')
      .order('position')
    if (error || !data) return []
    return data.map(parseVisaCatalogRow).filter((r): r is VisaCatalogRow => r !== null)
  } catch {
    return []
  }
}
