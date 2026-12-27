import type { SharedCountry } from '@/lib/countries/model'
import type { Province } from '@/lib/suppliers/areas'
import { categoryName, sortKeys, type SupplierCategory } from '@/lib/suppliers/groups'
import type { Supplier } from '@/lib/suppliers/schema'

export type SupplierLookups = {
  categories: SupplierCategory[]
  provinces: Province[]
  countries: SharedCountry[]
  /** false until migration 0065: old groups, no places / contacts / terms. */
  ready: boolean
}

/** Adds the names behind the stored codes, for showing and searching. */
export function describeSupplier<T extends Supplier>(s: T, { categories, provinces, countries }: SupplierLookups): T {
  const provinceOf = (code: string) => provinces.find((p) => p.code === code)
  const served = (s.serviceProvinces ?? []).map((code) => ({ name: provinceOf(code)?.name ?? code, aliases: provinceOf(code)?.aliases ?? [] }))
  const abroad = (s.serviceCountries ?? []).map((code) => {
    const country = countries.find((c) => c.code === code)
    return { name: code === 'VN' ? 'Cả nước' : (country?.name ?? code), aliases: country?.aliases ?? [] }
  })
  const own = s.provinceCode ? provinceOf(s.provinceCode) : undefined
  const serviceTypes = sortKeys(categories, s.serviceTypes)
  return {
    ...s,
    serviceTypes,
    groupNames: serviceTypes.map((key) => categoryName(categories, key)),
    provinceName: own?.name ?? s.provinceCode,
    areaNames: [...served, ...abroad].map((a) => a.name),
    areaAliases: [...(own?.aliases ?? []), ...[...served, ...abroad].flatMap((a) => a.aliases)],
  }
}
