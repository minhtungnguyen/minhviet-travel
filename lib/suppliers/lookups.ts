import 'server-only'
import { loadSharedCountries } from '@/lib/countries/load'
import { FALLBACK_CATEGORIES } from '@/lib/suppliers/groups'
import type { SupplierLookups } from '@/lib/suppliers/describe'
import type { SupplierRepository } from '@/lib/suppliers/repository'
import type { SupabaseClientLike } from '@/shared/supabase/types'

/** Groups, countries and provinces the supplier screens pick from. */
export async function loadSupplierLookups(client: SupabaseClientLike, repository: SupplierRepository, websiteId: string): Promise<SupplierLookups> {
  const [categories, provinces, countries] = await Promise.all([
    repository.listCategories(websiteId),
    repository.listProvinces(),
    loadSharedCountries(client).catch((error) => {
      console.error('[suppliers] could not load the shared countries', error)
      return null
    }),
  ])
  return { categories: categories?.length ? categories : FALLBACK_CATEGORIES, provinces, countries: countries ?? [], ready: Boolean(categories) }
}
