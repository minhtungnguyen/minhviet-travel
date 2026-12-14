import { describe, expect, it } from 'vitest'
import { missingItems, tourCompleteness, type CompletenessInput } from '@/lib/group-tours/completeness'
import { galleryAdvice } from '@/lib/group-tours/gallery-rules'

const full: CompletenessInput = {
  market: 'INTERNATIONAL',
  durationDays: 4,
  carrier: 'Sun PhuQuoc Airways',
  hotelStarsMin: 4,
  singleSupplementNote: 'Phụ thu phòng đơn 4.000.000đ',
  itinerary: [1, 2, 3, 4],
  includes: ['Vé máy bay'],
  excludes: ['Tiền tip'],
  childPolicy: ['Độ tuổi của trẻ em và em bé tính theo ngày khởi hành.'],
  notes: ['Visa: miễn visa Hồng Kông 14 ngày'],
  cancellationPolicy: ['Hủy trước 30 ngày mất cọc'],
  gallery: [1, 2, 3, 4, 5, 6],
  departures: [{ departureDate: '2027-02-08', priceAdult: 13_990_000, priceChild: 12_592_000 }],
}

describe('Đủ thông tin chưa?', () => {
  it('passes a complete international tour', () => {
    expect(missingItems(tourCompleteness(full, '2026-12-14'))).toEqual([])
  })
  it('lists what is missing: photos, past-only dates, age rule, visa', () => {
    const items = tourCompleteness(
      { ...full, gallery: [1, 2], departures: [{ departureDate: '2026-11-03', priceAdult: 1 }], childPolicy: ['Trẻ em 2–11 tuổi: 90%'], notes: [] },
      '2026-12-14',
    )
    expect(missingItems(items).map((i) => i.key)).toEqual(['photos', 'departures', 'child', 'visa'])
    expect(items.find((i) => i.key === 'photos')?.hint).toBe('có 2/6 ảnh')
  })
  it('does not ask for visa on a domestic tour', () => {
    expect(tourCompleteness({ ...full, market: 'DOMESTIC', notes: [] }, '2026-12-14').some((i) => i.key === 'visa')).toBe(false)
  })
})

describe('galleryAdvice', () => {
  it('warns under 6, is fine from 6, refuses above 15', () => {
    expect(galleryAdvice(0).level).toBe('warn')
    expect(galleryAdvice(4).message).toContain('Còn thiếu 2 ảnh')
    expect(galleryAdvice(6).level).toBe('ok')
    expect(galleryAdvice(12).level).toBe('ok')
    expect(galleryAdvice(16).level).toBe('error')
  })
})
