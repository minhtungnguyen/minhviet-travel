import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { SupabaseMasterDataRepository } from '@/modules/master-data/infrastructure/master-data.repository'
import type { Country } from '@/modules/master-data/domain/types'
import type { SupabaseClientLike } from '@/shared/supabase/types'
import { countryNameKey, type SharedCountry } from '@/lib/countries/model'

export const toSharedCountry = (c: Country): SharedCountry => ({
  code: c.code,
  name: c.nameVi ?? c.nativeName ?? c.name,
  nameEn: c.name,
  region: c.region ?? 'Khác',
  tourCode: c.tourCode,
  aliases: c.aliases,
  active: c.status === 'ACTIVE',
})

/** The shared list by Vietnamese name, or null while migration 0067 / seed 0073 are not on this database. */
export async function loadSharedCountries(client: SupabaseClientLike): Promise<SharedCountry[] | null> {
  const countries = await new SupabaseMasterDataRepository(client).listCountries()
  if (!countries.some((c) => c.nameVi)) return null
  return countries.map(toSharedCountry).sort((a, b) => a.name.localeCompare(b.name, 'vi'))
}

/** How many international tour ghép name each country, by ISO code. */
export async function countToursByCountry(client: SupabaseClientLike, countries: SharedCountry[]): Promise<Record<string, number>> {
  // group_tours is not in the generated types.
  const db = client as unknown as SupabaseClient
  const { data, error } = await db.from('group_tours').select('countries').eq('market', 'INTERNATIONAL').is('deleted_at', null)
  if (error) return {}
  const byName = new Map(countries.map((c) => [countryNameKey(c.name), c.code]))
  const counts: Record<string, number> = {}
  for (const row of (data ?? []) as { countries: string[] | null }[]) {
    for (const name of row.countries ?? []) {
      const code = byName.get(countryNameKey(name))
      if (code) counts[code] = (counts[code] ?? 0) + 1
    }
  }
  return counts
}
