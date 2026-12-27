import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { COUNTRY_CODES, suggestCountryCode } from '@/lib/group-tours/country-codes'
import { COUNTRY_REGIONS, findCountry, findNameConflict, groupByRegion, searchCountries, type SharedCountry } from '@/lib/countries/model'
import { codeOfMainCountry, mainCountryGroups, suggestMainCountry } from '@/lib/countries/tour-code'

/** The real list, read from the seed. */
const unquote = (s: string) => s.replaceAll("''", "'")
const COUNTRIES: SharedCountry[] = [
  ...readFileSync('database/seeds/0073_shared_countries.sql', 'utf8').matchAll(
    /^ {2}\('(\w\w)', '((?:[^']|'')+)', '((?:[^']|'')+)', '([^']+)', '(\w+)', (.+)::text\[\]\)/gm,
  ),
].map(([, code, nameEn, name, region, tourCode, aliases]) => ({
  code,
  nameEn: unquote(nameEn),
  name: unquote(name),
  region,
  tourCode,
  aliases: aliases.startsWith('array') ? [...aliases.matchAll(/'((?:[^']|'')+)'/g)].map((m) => unquote(m[1])) : [],
  active: true,
}))
const mainCode = (names: string[], domestic = false) => codeOfMainCountry(COUNTRIES, suggestMainCountry(COUNTRIES, names, domestic))

describe('danh mục nước (seed 0073)', () => {
  it('is complete and uses known regions', () => {
    expect(COUNTRIES).toHaveLength(198)
    expect(new Set(COUNTRIES.map((c) => c.code)).size).toBe(198)
    for (const c of COUNTRIES) expect(COUNTRY_REGIONS).toContain(c.region)
    expect(groupByRegion(COUNTRIES).flatMap((g) => g.items)).toHaveLength(198)
  })

  it('never gives one name to two countries', () => {
    for (const c of COUNTRIES) expect(findNameConflict(COUNTRIES, c)).toBeNull()
  })

  it('keeps the tour code every name had before the shared list', () => {
    for (const row of COUNTRY_CODES) {
      for (const name of row.aliases ?? []) {
        const country = findCountry(COUNTRIES, name)
        if (country) expect(`${name} ${country.tourCode}`).toBe(`${name} ${row.code}`)
      }
    }
    for (const c of COUNTRIES) {
      const before = suggestCountryCode([c.name], false)
      if (before) expect(`${c.name} ${c.tourCode}`).toBe(`${c.name} ${before}`)
    }
  })
})

describe('chọn nước', () => {
  it('finds without accents and by other names', () => {
    expect(searchCountries(COUNTRIES, 'nhat')[0].code).toBe('JP')
    expect(searchCountries(COUNTRIES, 'hong kong')[0].code).toBe('HK')
    expect(searchCountries(COUNTRIES, 'hoa ky')[0].code).toBe('US')
    expect(searchCountries(COUNTRIES, 'srl')[0].code).toBe('LK')
    expect(searchCountries(COUNTRIES, 'khong co')).toEqual([])
  })

  it('refuses a name of another country, not its own', () => {
    const japan = findCountry(COUNTRIES, 'Nhật Bản')!
    expect(findNameConflict(COUNTRIES, { ...japan, aliases: ['Hoa Kỳ'] })?.country.code).toBe('US')
    expect(findNameConflict(COUNTRIES, { ...japan, name: 'nhật  bản' })).toBeNull()
  })
})

describe('nước chính của mã tour', () => {
  it('uses the shared list', () => {
    expect(mainCode(['Hong Kong'])).toBe('HK')
    expect(mainCode(['Pháp', 'Ý'])).toBe('CA')
    expect(mainCode(['Việt Nam', 'Trung Quốc'])).toBe('TQ')
    expect(mainCode(['Đà Nẵng'], true)).toBe('VN')
    expect(mainCode(['Nước lạ'])).toBeNull()
  })

  it('falls back to the built-in codes before migration 0067', () => {
    expect(codeOfMainCountry(null, suggestMainCountry(null, ['Sri Lanka'], false))).toBe('SRL')
    expect(mainCountryGroups(null).flatMap((g) => g.items)).toHaveLength(COUNTRY_CODES.length)
  })

  it('hides countries that are switched off', () => {
    const list = COUNTRIES.map((c) => (c.code === 'JP' ? { ...c, active: false } : c))
    expect(mainCountryGroups(list).flatMap((g) => g.items).map((c) => c.value)).not.toContain('JP')
  })
})
