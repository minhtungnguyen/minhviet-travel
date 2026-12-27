import { describe, expect, it } from 'vitest'
import { buildProgramModel } from '@/lib/group-tours/program/model'
import { groupToursSeed } from '@/lib/group-tours/group-tours-seed'
import { groupTourPageSeeds } from '@/lib/group-tours/cms-content'

const content = groupTourPageSeeds['tour-ghep-quoc-te']
const site = { legalName: 'Minh Việt Travel', address: 'Tầng 3, 464 Lạch Tray, Hải Phòng', hotline: '0934 368 132', email: 'info@minhviettravel.com', website: 'minhviettravel.com' }
const hk = groupToursSeed.find((t) => t.slug === 'hong-kong-quang-chau-tham-quyen-5n4d')!
const build = (tour = hk, today = '2026-12-15') => buildProgramModel(tour, { today, site, texts: content.program, giftTexts: content.gifts, pickupTexts: content.pickup })

describe('buildProgramModel (file chương trình tour)', () => {
  it('never carries supplier, internal note, source or cost fields', () => {
    const secret = {
      ...hk,
      supplierId: '11111111-1111-4111-8111-111111111111',
      internalCode: 'MV_DSV_TQ_001',
      internalNote: 'GHI-CHU-NOI-BO giá vốn 9.000.000',
      sourceRef: 'FILE-NCC-BI-MAT.docx',
      spec: { ...hk.spec, compareSkip: ['xyz-skip'] },
    }
    const json = JSON.stringify(build(secret))
    for (const leak of ['11111111-1111', 'GHI-CHU-NOI-BO', 'FILE-NCC-BI-MAT', 'xyz-skip']) expect(json).not.toContain(leak)
  })
  it('prints the full MV_ code for customers, else the older code', () => {
    expect(build({ ...hk, internalCode: 'MV_DSV_TQ_001', code: 'DSV-HK-01' }).code).toBe('MV_DSV_TQ_001')
    expect(build({ ...hk, internalCode: undefined, code: 'COMBO-01' }).code).toBe('COMBO-01')
  })
  it('lists every vehicle of the trip', () => {
    const m = build({ ...hk, carrier: undefined, spec: undefined, transportModes: ['SLEEPER_BUS', 'HIGH_SPEED_TRAIN', 'FAST_FERRY', 'SPEEDBOAT'] })
    expect(m.facts.find((f) => f.label === 'Phương tiện')?.value).toBe('Xe giường nằm, Tàu hỏa cao tốc, Tàu thủy cao tốc, Cano cao tốc')
  })
  it('prints gifts, meals, the day badge and future dates only', () => {
    const m = build(hk, '2027-02-01')
    expect(m.gifts).toEqual([expect.objectContaining({ kindLabel: 'Trải nghiệm', title: 'Du thuyền ngắm hoàng hôn vịnh Victoria', day: 2 })])
    expect(m.facts.find((f) => f.label === 'Ăn uống')?.value).toBe('7 bữa chính · 4 bữa sáng')
    expect(m.itinerary.find((d) => d.day === 2)?.gift).toBe(true)
    expect(m.itinerary[0].meals.planeOnly).toBe(true)
    expect(m.departures.map((d) => d.date)).toEqual(['2027-02-09', '2027-02-23', '2027-03-09'])
  })
  it('moves visa and passport notes to "Giấy tờ cần chuẩn bị"', () => {
    const m = build()
    expect(m.docs.some((d) => d.startsWith('Visa đoàn Trung Quốc'))).toBe(true)
    expect(m.notes.some((n) => /visa/i.test(n))).toBe(false)
    const withPrefix = build({ ...hk, notes: ['Visa: nộp 2 ảnh 4x6'], visaInfo: 'Hộ chiếu còn hạn 6 tháng' })
    expect(withPrefix.docs).toEqual(['Hộ chiếu còn hạn 6 tháng', 'nộp 2 ảnh 4x6'])
  })
})
