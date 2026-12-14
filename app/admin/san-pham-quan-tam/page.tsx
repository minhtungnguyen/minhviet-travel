import type { Metadata } from 'next'
import type { SupabaseClient } from '@supabase/supabase-js'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'
import { getLeadDatabaseEnv } from '@/shared/env'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { ProductPopularityView } from '@/components/admin/product-popularity/product-popularity-view'
import { listProductOptions } from '@/lib/product-tags/catalog'
import { loadPopularity } from '@/lib/product-tags/run'

export const metadata: Metadata = { title: 'Sản phẩm được quan tâm | Minh Việt Travel Admin' }
export const dynamic = 'force-dynamic'

/**
 * Counts behind the "Được đặt nhiều / Được quan tâm nhiều / Xem nhiều" tags
 * (migrations/0070). Only totals per product: no visitor, name or phone.
 * Read with the service role after the permission check so every lead
 * counts (a salesperson's own RLS scope would give different numbers than
 * the nightly job).
 */
export default async function ProductPopularityPage() {
  const actor = await resolveActor()
  if (!hasPermission(actor, 'forms.submission.read')) return <AdminUnauthorized />
  const db = getLeadDatabaseEnv()
  const admin = getAdminSupabaseClient() as unknown as SupabaseClient
  let snapshot: Awaited<ReturnType<typeof loadPopularity>> | null = null
  let lastRun: string | null = null
  if (db) {
    try {
      snapshot = await loadPopularity(admin, db.websiteId)
      const { data } = await admin.from('product_popularity_tags').select('computed_at').eq('website_id', db.websiteId).order('computed_at', { ascending: false }).limit(1)
      lastRun = (data?.[0] as { computed_at?: string } | undefined)?.computed_at ?? null
    } catch {
      snapshot = null
    }
  }
  const options = db ? await listProductOptions(admin, db.websiteId) : []
  return <ProductPopularityView snapshot={snapshot} options={options} lastRun={lastRun} canRefresh={hasPermission(actor, 'settings.website.update')} />
}
