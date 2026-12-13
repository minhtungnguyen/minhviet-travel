import 'server-only'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'
import { DEAL_CATEGORY_SLUG } from '@/lib/deals/deal-config'
import { loadMediaUsageSources, matchMediaUsages, type MediaUsageFinder } from '@/modules/media/application/media-usage'

/**
 * Read-only usage lookup with the service-role client (documented exception
 * #4 next to admin-client.ts): the "is this photo still used?" check must see
 * banners, drafts and Share Kit posts the signed-in user may not be allowed
 * to read, or it would say "not used" and the trash would break the website.
 * MediaService checks the caller's permission before calling it, and it only
 * SELECTs; all writes stay on the caller's own client under RLS.
 */
export const findMediaUsages: MediaUsageFinder = async (assets) => {
  const sources = await loadMediaUsageSources(getAdminSupabaseClient(), assets, DEAL_CATEGORY_SLUG)
  return matchMediaUsages(assets, sources)
}
