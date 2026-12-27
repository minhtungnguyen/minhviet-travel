/**
 * The one list of countries every module picks from (owner 27/12/2026), kept in
 * table `countries` and edited at Admin → Danh mục nước. Client-safe, no I/O.
 * A module stores the shared Vietnamese name or the ISO code, never its own list.
 */
export type SharedCountry = {
  /** ISO 3166-1 alpha-2, the key. Never changes. */
  code: string
  /** Shared Vietnamese name. */
  name: string
  nameEn: string
  region: string
  /** Letters inside tour codes; countries without their own letters share one (Châu Âu = CA). */
  tourCode: string | null
  aliases: string[]
  active: boolean
}

export const COUNTRY_REGIONS = [
  'Đông Nam Á',
  'Đông Á',
  'Nam Á',
  'Trung Á & Kavkaz',
  'Trung Đông',
  'Châu Âu',
  'Bắc Mỹ',
  'Mỹ Latinh & Caribe',
  'Châu Đại Dương',
  'Châu Phi',
] as const

/** Same rule as country_name_key() in migration 0067: two names are one country when their keys match. */
export const countryNameKey = (name: string) => name.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase()

/** Looser, for the search box: no accents, no punctuation. */
export const countrySearchKey = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

const namesOf = (c: Pick<SharedCountry, 'name' | 'nameEn' | 'aliases'>) => [c.name, c.nameEn, ...c.aliases]

export function findCountry(countries: SharedCountry[], name: string): SharedCountry | undefined {
  const key = countryNameKey(name)
  return countries.find((c) => namesOf(c).some((n) => countryNameKey(n) === key))
}

/** Best matches first: name starts with the text, then a word starts with it, then anywhere. */
export function searchCountries(countries: SharedCountry[], query: string): SharedCountry[] {
  const q = countrySearchKey(query)
  if (!q) return countries
  const rank = (c: SharedCountry) => {
    if (c.code.toLowerCase() === q || c.tourCode?.toLowerCase() === q) return 0
    const names = namesOf(c).map(countrySearchKey)
    if (names.some((n) => n.startsWith(q))) return 1
    if (names.some((n) => n.includes(` ${q}`))) return 2
    return q.length > 2 && names.some((n) => n.includes(q)) ? 3 : null
  }
  return countries
    .map((country) => ({ country, rank: rank(country) }))
    .filter((r): r is { country: SharedCountry; rank: number } => r.rank !== null)
    .sort((a, b) => a.rank - b.rank)
    .map((r) => r.country)
}

/** The first name already used by another country, with that country. */
export function findNameConflict(countries: SharedCountry[], own: Pick<SharedCountry, 'code' | 'name' | 'nameEn' | 'aliases'>) {
  const others = countries.filter((c) => c.code !== own.code)
  for (const name of namesOf(own)) {
    const country = name.trim() ? findCountry(others, name) : undefined
    if (country) return { name, country }
  }
  return null
}

export function groupByRegion(countries: SharedCountry[]) {
  const regions = [...new Set([...COUNTRY_REGIONS, ...countries.map((c) => c.region)])]
  return regions.map((region) => ({ region, items: countries.filter((c) => c.region === region) })).filter((g) => g.items.length > 0)
}
