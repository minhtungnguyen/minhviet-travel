import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { buildMetrics, computeTags, tagConfigFromSettings, vnDaySince, type ComputedTag, type ProductMetrics, type TagConfig } from './compute'

/**
 * Reads the counts, computes the tags and replaces product_popularity_tags.
 * Used by the nightly job (/api/cron/tinh-nhan-san-pham) and by the
 * "Tính lại ngay" button in Admin → Sản phẩm được quan tâm. Service-role
 * client only (the tag table has no staff write policy).
 */
const SCOPE_ORDER: Record<string, number> = { WEBSITE: 0, ORGANIZATION: 1, GLOBAL: 2 }

export async function loadTagConfig(admin: SupabaseClient): Promise<TagConfig> {
  const { data } = await admin
    .from('setting_definitions')
    .select('key, default_value, setting_values(scope_level, value)')
    .like('key', 'product\\_tags.%')
  const rows = ((data ?? []) as { key: string; default_value: unknown; setting_values?: { scope_level: string; value: unknown }[] }[]).map((d) => {
    const values = [...(d.setting_values ?? [])].filter((v) => v.scope_level in SCOPE_ORDER).sort((a, b) => SCOPE_ORDER[a.scope_level] - SCOPE_ORDER[b.scope_level])
    return { key: d.key, value: values[0]?.value ?? d.default_value }
  })
  return tagConfigFromSettings(rows)
}

export type PopularitySnapshot = { config: TagConfig; metrics: ProductMetrics[]; tags: ComputedTag[] }

export async function loadPopularity(admin: SupabaseClient, websiteId: string, now = new Date()): Promise<PopularitySnapshot> {
  const config = await loadTagConfig(admin)
  const viewsSince = vnDaySince(config.views.days, now)
  const interestSince = vnDaySince(config.interest.days, now)
  const bookedSince = new Date(now.getTime() - config.booked.days * 86_400_000).toISOString()
  const since = viewsSince < interestSince ? viewsSince : interestSince

  const [daily, won] = await Promise.all([
    admin
      .from('product_engagement_daily')
      .select('product_type, product_key, kind, day, visitors')
      .eq('website_id', websiteId)
      .gte('day', since)
      .limit(20000),
    admin
      .from('form_submissions')
      .select('product_type, product_key, phone, stage_changed_at, updated_at')
      .eq('website_id', websiteId)
      .eq('sales_stage', 'won')
      .neq('status', 'SPAM')
      .is('duplicate_of', null)
      .not('product_type', 'is', null)
      .limit(5000),
  ])
  if (daily.error) throw new Error(`product_engagement_daily: ${daily.error.code ?? daily.error.message}`)
  if (won.error) throw new Error(`form_submissions: ${won.error.code ?? won.error.message}`)

  const booked = ((won.data ?? []) as { product_type: string; product_key: string; phone: string | null; stage_changed_at: string | null; updated_at: string }[])
    .filter((l) => (l.stage_changed_at ?? l.updated_at) >= bookedSince)
    .map((l) => ({ product_type: l.product_type, product_key: l.product_key, phone: l.phone ?? '' }))
  const metrics = buildMetrics((daily.data ?? []) as never, booked, { viewsSince, interestSince })
  return { config, metrics, tags: computeTags(metrics, config) }
}

export async function refreshProductTags(admin: SupabaseClient, websiteId: string, now = new Date()) {
  const snapshot = await loadPopularity(admin, websiteId, now)
  const computedAt = now.toISOString()
  const del = await admin.from('product_popularity_tags').delete().eq('website_id', websiteId)
  if (del.error) throw new Error(`delete tags: ${del.error.code ?? del.error.message}`)
  if (snapshot.tags.length > 0) {
    const ins = await admin.from('product_popularity_tags').insert(
      snapshot.tags.map((t) => ({
        website_id: websiteId,
        product_type: t.type,
        product_key: t.key,
        tag: t.tag,
        label: t.label,
        rank: t.rank,
        metric: t.metric,
        computed_at: computedAt,
      })),
    )
    if (ins.error) throw new Error(`insert tags: ${ins.error.code ?? ins.error.message}`)
  }
  // "Already counted today" rows are only needed for today; keep 2 days for safety.
  await admin.from('product_engagement_seen').delete().lt('day', vnDaySince(2, now))
  return { tags: snapshot.tags.length, products: snapshot.metrics.length, enabled: snapshot.config.enabled }
}

/** When the tags were last computed; null = never, or no product earned a tag. */
export async function lastProductTagRun(client: SupabaseClient, websiteId: string): Promise<string | null> {
  const { data } = await client.from('product_popularity_tags').select('computed_at').eq('website_id', websiteId).order('computed_at', { ascending: false }).limit(1)
  return (data?.[0] as { computed_at?: string } | undefined)?.computed_at ?? null
}
