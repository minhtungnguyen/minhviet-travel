import { describe, expect, it } from 'vitest'
import { COUNTRY_CODES, suggestCountryCode } from '@/lib/group-tours/country-codes'
import { nextInternalCode } from '@/lib/group-tours/pricing'
import { internalTourCodeSchema } from '@/modules/group-tours/schemas/group-tour.schema'

describe('mã nước của mã tour', () => {
  it('has unique codes the database accepts, never MV', () => {
    const codes = COUNTRY_CODES.map((c) => c.code)
    expect(new Set(codes).size).toBe(codes.length)
    for (const code of codes) {
      expect(code).toMatch(/^[A-Z]{2,3}$/)
      expect(code).not.toBe('MV')
      expect(internalTourCodeSchema.safeParse(nextInternalCode('TAT', code, [])).success).toBe(true)
    }
  })

  it('keeps every code used before 27/12/2026', () => {
    const codes = COUNTRY_CODES.map((c) => c.code)
    for (const old of ['TQ', 'HK', 'MC', 'DL', 'HQ', 'NB', 'TL', 'SG', 'ML', 'ID', 'LA', 'CP', 'PL', 'AD', 'DB', 'UC', 'CA', 'MY', 'VN']) expect(codes).toContain(old)
  })

  it('never gives one name to two codes', () => {
    const names = COUNTRY_CODES.flatMap((c) => [c.label, ...(c.aliases ?? [])].map((n) => n.normalize('NFC').toLowerCase()))
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([])
  })

  it('suggests from the tour countries', () => {
    expect(suggestCountryCode(['Sri Lanka'], false)).toBe('SRL')
    expect(suggestCountryCode(['srilanka'], false)).toBe('SRL')
    expect(suggestCountryCode(['Hong Kong'], false)).toBe('HK')
    expect(suggestCountryCode(['Các Tiểu vương quốc Ả Rập Thống nhất (UAE)'], false)).toBe('DB')
    expect(suggestCountryCode(['Pháp', 'Ý'], false)).toBe('CA')
    expect(suggestCountryCode(['Malaysia', 'Singapore'], false)).toBe('ML')
    expect(suggestCountryCode(['Việt Nam', 'Trung Quốc'], false)).toBe('TQ')
    expect(suggestCountryCode(['Đà Nẵng', 'Huế'], true)).toBe('VN')
    expect(suggestCountryCode(['Nước lạ'], false)).toBe('')
    expect(suggestCountryCode([], false)).toBe('')
  })
})
