import { describe, expect, it } from 'vitest'
import { areaPricesInText, pickupPriceSources, pickupPriceWarnings, type PricedPoint } from '@/lib/group-tour-pickups/price-check'

const NOTE = 'Tết Dương lịch · Từ Hà Nội 2.750.000đ, từ Hải Phòng 2.990.000đ'
const point = (area: string, adjustType: PricedPoint['adjustType'], amountAdult?: number, adjustUnit: PricedPoint['adjustUnit'] = 'PER_GUEST'): PricedPoint => ({ area, adjustType, adjustUnit, amountAdult })
const baiDinh = pickupPriceSources({ departures: [{ departureDate: '2027-01-01', priceAdult: 2_750_000, note: NOTE }] })

describe('areaPricesInText', () => {
  it('reads the price after each area name, short names included', () => {
    expect(areaPricesInText(NOTE, ['Hải Phòng', 'Hà Nội'])).toEqual([{ area: 'Hà Nội', amount: 2_750_000 }, { area: 'Hải Phòng', amount: 2_990_000 }])
    expect(areaPricesInText('HN: 2,75 triệu; HP: 2,99tr', ['Hải Phòng', 'Hà Nội'])).toEqual([{ area: 'Hà Nội', amount: 2_750_000 }, { area: 'Hải Phòng', amount: 2_990_000 }])
    expect(areaPricesInText('Sài Gòn 5.000.000đ', ['TP. Hồ Chí Minh'])).toEqual([{ area: 'TP. Hồ Chí Minh', amount: 5_000_000 }])
  })
  it('does not take a difference or a note without money for a price', () => {
    expect(areaPricesInText('Hà Nội phụ thu 1.200.000đ, Hải Phòng giảm 900.000đ', ['Hải Phòng', 'Hà Nội'])).toEqual([])
    expect(areaPricesInText('Điểm đón: HP – Hạ Long', ['Hải Phòng', 'Hạ Long'])).toEqual([])
  })
})

describe('pickupPriceWarnings', () => {
  it('catches the discount taken twice (Bái Đính 27/12/2026)', () => {
    const found = pickupPriceWarnings([point('Hải Phòng', 'NONE'), point('Hà Nội', 'DISCOUNT', 240_000)], baiDinh)
    expect(found.map((w) => w.kind)).toEqual(['mismatch', 'mismatch'])
    expect(found[0].message).toContain('đón Hà Nội giá 2.750.000đ')
    expect(found[0].message).toContain('khách trả 2.510.000đ')
    expect(found[1].message).toContain('đón Hải Phòng giá 2.990.000đ')
  })
  it('tells a mistake repeated on many dates once', () => {
    const departures = ['2027-01-01', '2027-01-08', '2027-01-15'].map((departureDate) => ({ departureDate, priceAdult: 2_750_000, note: NOTE }))
    expect(pickupPriceWarnings([point('Hải Phòng', 'NONE'), point('Hà Nội', 'NONE')], pickupPriceSources({ departures }))).toHaveLength(1)
  })
  it('is quiet once the points fit', () => {
    expect(pickupPriceWarnings([point('Hải Phòng', 'SURCHARGE', 240_000), point('Hà Nội', 'NONE')], baiDinh)).toEqual([])
    expect(pickupPriceWarnings([point('Hải Phòng', 'NONE'), point('Hà Nội', 'CONTACT')], pickupPriceSources({ departures: [{ departureDate: '2027-01-01', priceAdult: 2_990_000, note: NOTE }] }))).toEqual([])
  })
  it('asks when nobody pays the tour price, or when a full price sits in the difference box', () => {
    const plain = [{ label: 'Ngày đi', adult: 2_000_000 }]
    expect(pickupPriceWarnings([point('Hải Phòng', 'SURCHARGE', 100_000), point('Hà Nội', 'DISCOUNT', 100_000)], plain)).toMatchObject([{ kind: 'check' }])
    expect(pickupPriceWarnings([point('Hải Phòng', 'NONE'), point('Hà Nội', 'SURCHARGE', 1_900_000)], plain)[0].message).toContain('giá trọn gói')
    expect(pickupPriceWarnings([point('Hải Phòng', 'NONE'), point('Hà Nội', 'SURCHARGE', 1_900_000, 'PER_GROUP')], plain)).toEqual([])
  })
})
