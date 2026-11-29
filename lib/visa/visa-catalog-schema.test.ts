import { describe, expect, it } from 'vitest'
import { visaCatalog, visaSupportServices } from '@/lib/visa/visa-catalog'
import {
  countryToInput,
  looksLikePrice,
  parseVisaCatalogRow,
  rowToCountry,
  rowToSupportService,
  servicesToText,
  supportServiceToInput,
  textToServices,
  visaCatalogEntryInputSchema,
} from '@/lib/visa/visa-catalog-schema'

describe('visa catalogue schema', () => {
  it('accepts every country and service shipped in code (so "Nạp danh mục" never fails)', () => {
    for (const country of visaCatalog) {
      const result = visaCatalogEntryInputSchema.safeParse(countryToInput(country))
      expect(result.success, `${country.country}: ${result.error?.issues[0]?.message}`).toBe(true)
    }
    for (const service of visaSupportServices) {
      expect(visaCatalogEntryInputSchema.safeParse(supportServiceToInput(service, 'x')).success).toBe(true)
    }
  })

  it('refuses prices so agent prices cannot reach the site', () => {
    for (const text of ['130$', '45 USD', '2.500.000đ', '1,2 triệu', '500k', 'phí 90 EUR', '300 nghìn']) {
      expect(looksLikePrice(text), text).toBe(true)
    }
    const input = { ...countryToInput(visaCatalog[0]), services: [{ name: 'Visa du lịch', stay: 'Giá 75 USD' }] }
    expect(visaCatalogEntryInputSchema.safeParse(input).success).toBe(false)
  })

  it('does not mistake stay or processing text for a price', () => {
    for (const text of ['Lưu trú tối đa 30 ngày', 'Khoảng 2 đến 5 ngày làm việc', 'Visa 10 năm', 'C-3-91', '5 năm, 10 năm']) {
      expect(looksLikePrice(text), text).toBe(false)
    }
  })

  it('requires a region and at least one visa type for a country', () => {
    const base = countryToInput(visaCatalog[0])
    expect(visaCatalogEntryInputSchema.safeParse({ ...base, region: null }).success).toBe(false)
    expect(visaCatalogEntryInputSchema.safeParse({ ...base, services: [] }).success).toBe(false)
  })

  it('round-trips the services textarea', () => {
    const services = [{ name: 'Visa du lịch 1 lần', stay: 'Lưu trú tối đa 15 ngày' }, { name: 'E-visa' }]
    expect(textToServices(servicesToText(services))).toEqual(services)
    expect(textToServices('  A | b | c \n\n B ')).toEqual([{ name: 'A', stay: 'b | c' }, { name: 'B' }])
  })

  it('maps table rows to the page shapes and drops invalid rows', () => {
    const row = parseVisaCatalogRow({
      id: '1',
      kind: 'COUNTRY',
      slug: 'nhat-ban',
      name: 'Nhật Bản',
      region: 'dong-a',
      processing: null,
      apply_note: 'Nộp tại Hà Nội',
      summary: null,
      services: [{ name: 'Visa du lịch', stay: null }],
      image_src: '/a.webp',
      image_alt: null,
      is_evisa: false,
      position: 0,
      status: 'ACTIVE',
    })
    expect(row && rowToCountry(row)).toEqual({
      id: 'nhat-ban',
      country: 'Nhật Bản',
      region: 'dong-a',
      processing: undefined,
      apply: 'Nộp tại Hà Nội',
      services: [{ name: 'Visa du lịch', stay: undefined }],
      image: { src: '/a.webp', alt: 'Nhật Bản' },
      isEvisa: undefined,
    })
    expect(row && rowToSupportService(row)).toBeNull()
    expect(parseVisaCatalogRow({ id: '2', kind: 'OTHER' })).toBeNull()
  })
})
