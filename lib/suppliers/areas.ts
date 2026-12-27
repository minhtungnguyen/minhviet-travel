import type { SharedCountry } from '@/lib/countries/model'

/**
 * Where a supplier is and serves. One list to pick from: the shared countries
 * plus the provinces of Vietnam (table `provinces`, 34 units, with old province
 * names and well-known places as other names). A province is coded "VN-<code>".
 */
export type Province = { code: string; name: string; aliases: string[] }

export const provinceAreaCode = (code: string) => `VN-${code}`

/** Provinces in the shape of the country picker, so one box covers both. */
export function areaOptions(countries: SharedCountry[], provinces: Province[]): SharedCountry[] {
  return [
    ...provinces.map((p) => ({ code: provinceAreaCode(p.code), name: p.name, nameEn: p.name, region: 'Tỉnh thành', tourCode: null, aliases: p.aliases, active: true })),
    ...countries,
  ]
}

export const toAreaCodes = (s: { serviceCountries?: string[]; serviceProvinces?: string[] }) => [
  ...(s.serviceProvinces ?? []).map(provinceAreaCode),
  ...(s.serviceCountries ?? []),
]

export function fromAreaCodes(codes: string[]) {
  return {
    serviceProvinces: codes.filter((c) => c.startsWith('VN-')).map((c) => c.slice(3)),
    serviceCountries: codes.filter((c) => !c.startsWith('VN-')),
  }
}
