import { COUNTRY_CODE_GROUPS, suggestCountryCode } from '@/lib/group-tours/country-codes'
import { findCountry, groupByRegion, type SharedCountry } from '@/lib/countries/model'

/**
 * "Nước chính" of a tour code. With the shared list, the value picked is the
 * ISO code and the letters come from the list; before migration 0067 (null) the
 * built-in codes are offered and the value is the letters themselves.
 */
export function mainCountryGroups(shared: SharedCountry[] | null, selected = '') {
  if (!shared) return COUNTRY_CODE_GROUPS.map(({ group, items }) => ({ group, items: items.map((c) => ({ value: c.code, label: c.label, code: c.code as string | null })) }))
  return groupByRegion(shared.filter((c) => c.active || c.code === selected)).map(({ region, items }) => ({
    group: region,
    items: items.map((c) => ({ value: c.code, label: c.name, code: c.tourCode })),
  }))
}

/** The first country of the tour; Việt Nam only when no other one is named, as cross-border tours list it too. '' = staff pick. */
export function suggestMainCountry(shared: SharedCountry[] | null, names: string[], domestic: boolean): string {
  if (!shared) return suggestCountryCode(names, domestic)
  if (domestic) return 'VN'
  const codes = names.map((name) => findCountry(shared, name)?.code).filter((code): code is string => Boolean(code))
  return codes.find((code) => code !== 'VN') ?? codes[0] ?? ''
}

export function codeOfMainCountry(shared: SharedCountry[] | null, value: string): string | null {
  if (!shared) return value
  return shared.find((c) => c.code === value)?.tourCode ?? null
}
