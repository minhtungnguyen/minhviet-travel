import { describe, expect, it } from 'vitest'
import { groupToursSeed } from '@/lib/group-tours/group-tours-seed'
import {
  buildComparison,
  groupMembers,
  isGroupCandidate,
  NO_INFO,
  pendingSuggestions,
  proposeGroupKey,
  publicSpec,
  routeOverlap,
  sameRouteChoices,
  shoppingSummary,
  suggestionsFor,
  tipLines,
} from '@/lib/group-tours/compare'
import type { GroupTour } from '@/modules/group-tours/schemas/group-tour.schema'

const TODAY = '2026-11-30'
const byCode = (code: string) => {
  const t = groupToursSeed.find((x) => x.code === code)
  if (!t) throw new Error(`seed tour ${code} missing`)
  return t
}
const chinaFour = groupToursSeed.filter((t) => t.market === 'INTERNATIONAL' && t.durationDays === 4 && t.countries.includes('Trung Quốc'))

describe('gợi ý gom nhóm cùng hành trình', () => {
  const c4 = byCode('COMBO-04')
  const c5 = byCode('COMBO-05')
  const c7 = byCode('COMBO-07')

  it('3 combo Đà Nẵng 4N3Đ trùng 4/5 điểm nên được gợi ý', () => {
    expect(routeOverlap(c4, c5)).toBeCloseTo(0.8)
    expect(isGroupCandidate(c4, c5)).toBe(true)
    expect(suggestionsFor(c4, groupToursSeed).map((t) => t.code)).toEqual(expect.arrayContaining(['COMBO-05', 'COMBO-07']))
  })

  it('3 tour Trung Quốc 4N3Đ khác điểm đến nên KHÔNG gợi ý', () => {
    expect(chinaFour.length).toBeGreaterThanOrEqual(3)
    for (const a of chinaFour) for (const b of chinaFour) if (a.id !== b.id) expect(isGroupCandidate(a, b)).toBe(false)
  })

  it('khác số ngày, đã bỏ qua hoặc đã chung nhóm thì không gợi ý nữa', () => {
    expect(isGroupCandidate(c4, { ...c5, durationDays: 5 })).toBe(false)
    const skipped: GroupTour = { ...c4, spec: { compareSkip: [c5.id] } }
    expect(isGroupCandidate(skipped, c5)).toBe(false)
    expect(isGroupCandidate(c5, skipped)).toBe(false)
    const grouped = [
      { ...c4, compareGroup: 'da-nang-4n3d' },
      { ...c5, compareGroup: 'da-nang-4n3d' },
    ]
    expect(suggestionsFor(grouped[0], grouped)).toEqual([])
    expect(pendingSuggestions(grouped)).toEqual([])
  })

  it('pendingSuggestions liệt kê mỗi cặp một lần', () => {
    const pairs = pendingSuggestions([c4, c5, c7])
    expect(pairs).toHaveLength(3)
  })

  it('đặt tên nhóm theo điểm chung + số ngày, không trùng tên đang dùng', () => {
    const key = proposeGroupKey(c4, c5, [])
    expect(key).toMatch(/^[a-z0-9-]+-4n3d$/)
    expect(proposeGroupKey(c4, c5, [key])).toBe(`${key}-2`)
    expect(proposeGroupKey({ ...c4, compareGroup: 'nhom-cu' }, c5, [])).toBe('nhom-cu')
    expect(groupMembers({ id: c4.id, compareGroup: 'x' }, [{ ...c4, compareGroup: 'x' }, { ...c5, compareGroup: 'x', status: 'ARCHIVED' }])).toHaveLength(1)
  })
})

describe('bảng so sánh', () => {
  const a: GroupTour = {
    ...byCode('COMBO-04'),
    compareGroup: 'dn',
    spec: { shoppingStops: 0, tipNote: '5 USD/ngày', tipIncluded: false, recommendedReason: 'Cân bằng giá và số điểm' },
  }
  const b: GroupTour = {
    ...byCode('COMBO-05'),
    compareGroup: 'dn',
    spec: { shoppingStops: 2, shoppingPlaces: [{ name: 'Cửa hàng đá mỹ nghệ', day: 1 }, { name: 'Cửa hàng đặc sản' }] },
  }

  it('có dòng Phương tiện, kể cả tàu cao tốc, cano và xe giường nằm', () => {
    const cmp = buildComparison([{ ...a, transportModes: ['SLEEPER_BUS', 'FAST_FERRY'] }, { ...b, transportModes: ['FLIGHT', 'HIGH_SPEED_TRAIN', 'SPEEDBOAT'] }], TODAY)
    const row = (key: string) => cmp.rows.find((r) => r.key === key)?.cells
    expect(row('transport')?.map((c) => c.lines)).toEqual([['Xe giường nằm', 'Tàu thủy cao tốc'], ['Máy bay', 'Tàu hỏa cao tốc', 'Cano cao tốc']])
    expect(row('road')?.[0].lines[0]).toBe('Xe giường nằm')
    expect(row('road')?.[1].lines).toEqual(['Không'])
  })

  it('ghi điểm khác nhau bằng lời và gom dòng giống nhau', () => {
    const cmp = buildComparison([a, b], TODAY)
    const sights = cmp.rows.find((r) => r.key === 'sights')
    expect(sights?.cells[1].note).toContain('Cù Lao Chàm')
    expect(cmp.rows.map((r) => r.key)).toEqual(expect.arrayContaining(['price', 'shopping', 'tip']))
    // Tour trong nước chưa khai tip: mặc định tự nguyện (owner 14/12/2026).
    expect([...cmp.rows, ...cmp.same].find((r) => r.key === 'tip')?.cells[1].lines).toEqual(['Tip tự nguyện, không bắt buộc, chưa gồm trong giá'])
    expect(NO_INFO).toBe('Chưa có thông tin')
  })

  it('nhãn theo quy tắc: khuyên chọn, No Shop, giá tốt nhất', () => {
    const cmp = buildComparison([a, b], TODAY)
    const kinds = (i: number) => cmp.columns[i].badges.map((x) => x.kind)
    expect(kinds(0)).toEqual(expect.arrayContaining(['recommended', 'no_shop', 'cheapest']))
    expect(kinds(1)).not.toContain('cheapest')
    expect(cmp.columns[0].badges.find((x) => x.kind === 'recommended')?.reason).toBe('Cân bằng giá và số điểm')
  })

  it('mục Mua sắm và tiền tip', () => {
    expect(shoppingSummary(a)).toEqual({ noShop: true, lines: ['No Shop, không ghé điểm mua sắm'] })
    expect(shoppingSummary(b).lines).toEqual(['2 điểm mua sắm bắt buộc', 'Ngày 1: Cửa hàng đá mỹ nghệ', 'Cửa hàng đặc sản'])
    expect(shoppingSummary(byCode('COMBO-07')).lines).toEqual([])
    expect(tipLines(a)).toEqual(['Tip theo chương trình, chưa gồm trong giá', '5 USD/ngày'])
  })

  it('tiền tip: tách HDV / lái xe, ngoại tệ, cả chuyến; quốc tế chưa khai thì để trống', () => {
    const intl = groupToursSeed.find((t) => t.market === 'INTERNATIONAL') as GroupTour
    const days = intl.durationDays
    expect(tipLines({ ...intl, spec: {} })).toEqual([])
    expect(tipLines({ ...intl, spec: { tipMode: 'REQUIRED', tipGuidePerDay: 3, tipDriverPerDay: 2, tipCurrency: 'USD' } })).toEqual([
      'Tip theo chương trình, chưa gồm trong giá',
      'Mỗi khách mỗi ngày: HDV 3 USD, lái xe 2 USD',
      `Cả chuyến ${days} ngày khoảng ${5 * days} USD/khách`,
    ])
    expect(tipLines({ ...intl, spec: { tipMode: 'INCLUDED', tipTotalPerDay: 100000 } })).toEqual(['Đã gồm tip HDV và lái xe trong giá tour'])
    expect(tipLines({ ...intl, spec: { tipMode: 'SUGGESTED', tipTotalPerDay: 100000 } })[1]).toBe('Mỗi khách mỗi ngày: HDV và lái xe 100.000đ')
  })

  it('trang tour chỉ hiện nhóm khi có từ 2 tour đang mở bán', () => {
    expect(sameRouteChoices(a, [a, b], TODAY).map((t) => t.id)).toEqual([a.id, b.id])
    expect(sameRouteChoices(a, [a, { ...b, status: 'DRAFT' }], TODAY)).toEqual([])
    expect(sameRouteChoices({ ...a, compareGroup: undefined }, [a, b], TODAY)).toEqual([])
  })

  it('trang công khai không lộ danh sách đã bỏ qua', () => {
    const t = publicSpec({ ...a, spec: { ...a.spec, compareSkip: ['x'] } })
    expect(t.spec?.compareSkip).toBeUndefined()
    expect(t.spec?.recommendedReason).toBe('Cân bằng giá và số điểm')
  })
})

describe('compare page links', () => {
  it('builds and reads ?tour= safely', async () => {
    const { comparePageHref, parseCompareParam } = await import('@/lib/group-tours/compare-links')
    expect(comparePageHref('INTERNATIONAL', ['a', 'b'])).toBe('/tour-ghep-quoc-te/so-sanh?tour=a,b')
    expect(parseCompareParam('a,b,a,<x>,c,d,e')).toEqual(['a', 'b', 'c', 'd'])
    expect(parseCompareParam(undefined)).toEqual([])
  })
})
