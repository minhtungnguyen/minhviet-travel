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
  childPolicy: ['Tuổi của trẻ được tính theo ngày khởi hành của đoàn, không phải ngày đặt tour.'],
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
  it('accepts a road tour across the border without a named bus company', () => {
    const road = {
      ...full,
      carrier: null,
      transportModes: ['BUS'],
      transportNote: 'Xe 45 chỗ, xuất cảnh cửa khẩu Hữu Nghị (Lạng Sơn)',
      notes: ['Visa: đi bằng giấy thông hành, nộp 2 ảnh 4x6 và CCCD'],
    }
    expect(missingItems(tourCompleteness(road, '2026-12-14'))).toEqual([])
    const bare = tourCompleteness({ ...road, transportNote: null }, '2026-12-14').find((i) => i.key === 'transport')
    expect(bare).toMatchObject({ ok: false, hint: 'thiếu loại xe hoặc cửa khẩu' })
  })
  it('still asks a flight tour for the airline', () => {
    const item = tourCompleteness({ ...full, carrier: null, transportModes: ['FLIGHT', 'BUS'], transportNote: 'Xe 29 chỗ' }, '2026-12-14').find((i) => i.key === 'transport')
    expect(item).toMatchObject({ ok: false, hint: 'thiếu hãng bay' })
  })
  it('counts a child % as price and age rule (the web prints the age line)', () => {
    const item = tourCompleteness({ ...full, childPolicy: [], childPercent: 90 }, '2026-12-14').find((i) => i.key === 'child')
    expect(item?.ok).toBe(true)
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
