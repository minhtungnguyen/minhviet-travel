import 'server-only'
import { cache } from 'react'
import { createClient } from '@supabase/supabase-js'
import { addDays, todayInVietnam } from '@/lib/group-tours/derive'
import { COMBO_PUBLIC_COLUMNS, DEPARTURE_COLUMNS, mapCombo, mapDeparture, readAll } from '@/lib/scheduled-combos/admin-repository'
import type { Combo, ComboDeparture } from '@/lib/scheduled-combos/schema'

/** Cleared after every save or approval in the admin. */
export const SCHEDULED_COMBOS_TAG = 'scheduled-combos'

/**
 * `next build` keeps fetch answers in .next/cache and reuses them in the next
 * build, so a deploy could put days-old prices back on the page. The start
 * time of this process in a header makes every build and restart ask again.
 */
const STARTED_AT = String(Date.now())
const freshFetch: typeof fetch = (input, init) => {
  const headers = new Headers(init?.headers)
  headers.set('x-started-at', STARTED_AT)
  return fetch(input, { ...init, headers, next: { revalidate: 300, tags: [SCHEDULED_COMBOS_TAG] } })
}

/**
 * Published combos for the website. Cookie-less anon client: pages stay ISR and
 * RLS returns only published combos, never seats or supplier. Before migration
 * 0057 (or when the database is unreachable) the list is empty and /combo looks
 * exactly as it did.
 */
export const getScheduledCombos = cache(async (): Promise<Combo[]> => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anonKey) return []
  try {
    const db = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: freshFetch } })
    const { data: website } = await db.from('websites').select('id').ilike('domain', 'minhviettravel.com').is('deleted_at', null).maybeSingle()
    if (!website) return []
    const { data, error } = await db.from('combos').select(COMBO_PUBLIC_COLUMNS).eq('website_id', website.id as string).eq('status', 'PUBLISHED').is('deleted_at', null).order('position').order('name')
    if (error) throw error
    const rows = (data ?? []) as unknown as Record<string, unknown>[]
    if (!rows.length) return []
    const dates = new Map<string, ComboDeparture[]>()
    const found = await readAll((from, to) =>
      db.from('combo_departures').select(DEPARTURE_COLUMNS).in('combo_id', rows.map((r) => r.id as string)).eq('is_open', true).gte('departure_date', addDays(todayInVietnam(), 0)).order('departure_date').order('outbound_time').order('id').range(from, to),
    )
    for (const row of found) {
      const d = mapDeparture(row)
      if (d) dates.set(String(row.combo_id), [...(dates.get(String(row.combo_id)) ?? []), d])
    }
    return rows.flatMap((r) => mapCombo(r, dates.get(String(r.id)) ?? []) ?? [])
  } catch (error) {
    console.warn('[scheduled-combos] not available:', error instanceof Error ? error.message : (error as { message?: string })?.message)
    return []
  }
})

export async function getScheduledCombo(slug: string) {
  return (await getScheduledCombos()).find((c) => c.slug === slug) ?? null
}
