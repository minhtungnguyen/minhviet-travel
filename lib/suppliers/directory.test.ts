import { describe, expect, it } from 'vitest'
import type { Supplier } from '@/lib/suppliers/schema'
import {
  EMPTY_SUPPLIER_FILTERS,
  filterSuppliers,
  groupCounts,
  hasSupplierFilters,
  parseSupplierFilters,
  productSummary,
  supplierFiltersHref,
  supplierStats,
  telHref,
} from '@/lib/suppliers/directory'
import { shortNameFromContract } from '@/lib/suppliers/short-name'

const GROUPS = ['GROUP_TOUR', 'HOTEL', 'TRANSPORT']
const make = (over: Partial<Supplier>): Supplier => ({ id: over.code ?? 'x', code: 'X', fullName: 'X', serviceTypes: [], status: 'ACTIVE', ...over }) as Supplier
const list = [
  make({ code: 'APHBS', fullName: 'CÔNG TY CỔ PHẦN AN PHÚ HƯNG', shortName: 'An Phú Hưng', serviceTypes: ['HOTEL'], relation: 'DIRECT', hotelCount: 1, productNames: ['Khách sạn Bamboo Sapa'], taxCode: '5300000000' }),
  make({ code: 'NLT', fullName: 'Công ty TNHH New Life Travel', shortName: 'New Life Travel', serviceTypes: ['GROUP_TOUR', 'TRANSPORT'], groupNames: ['Tour ghép', 'Vận chuyển'], contactPhone: '0912 345.678' }),
  make({ code: 'DSV', fullName: 'Di Sản Việt', comboCount: 2, tourCount: 1, status: 'INACTIVE' }),
]
const codes = (over: Parameters<typeof filterSuppliers>[1] | object) => filterSuppliers(list, { ...EMPTY_SUPPLIER_FILTERS, ...over }).map((s) => s.code)

describe('supplier directory', () => {
  it('searches without accents, by product name, group, tax code and phone', () => {
    expect(codes({ q: 'phu hung' })).toEqual(['APHBS'])
    expect(codes({ q: 'bamboo' })).toEqual(['APHBS'])
    expect(codes({ q: 'van chuyen' })).toEqual(['NLT'])
    expect(codes({ q: '5300 000' })).toEqual(['APHBS'])
    expect(codes({ q: '0912345678' })).toEqual(['NLT'])
    expect(codes({ q: 'khong co' })).toEqual([])
  })

  it('filters by group, relation, status and what is missing', () => {
    expect(codes({})).toEqual(['APHBS', 'NLT'])
    expect(codes({ group: 'TRANSPORT' })).toEqual(['NLT'])
    expect(codes({ relation: 'DIRECT' })).toEqual(['APHBS'])
    expect(codes({ status: 'ngung' })).toEqual(['DSV'])
    expect(codes({ status: 'tat-ca', group: 'NONE' })).toEqual(['DSV'])
    expect(codes({ gap: 'sdt' })).toEqual(['APHBS'])
    expect(codes({ gap: 'san-pham' })).toEqual(['NLT'])
  })

  it('counts cards and chips', () => {
    expect(supplierStats(list)).toEqual({ active: 2, noPhone: 1, noAddress: 2, noProduct: 1 })
    expect(groupCounts(list, 'dung', GROUPS)).toMatchObject({ ALL: 2, GROUP_TOUR: 1, TRANSPORT: 1, HOTEL: 1, NONE: 0 })
    expect(productSummary(list[2])).toBe('1 tour · 2 combo')
  })

  it('keeps filters in the URL and drops unknown values', () => {
    const f = parseSupplierFilters({ q: ' hạ long ', nhom: 'hotel', 'quan-he': 'agent', tt: 'tat-ca', thieu: 'dia-chi', 'khu-vuc': 'vn-hp' }, GROUPS)
    expect(parseSupplierFilters(Object.fromEntries(new URLSearchParams(supplierFiltersHref(f).split('?')[1])), GROUPS)).toEqual(f)
    const empty = parseSupplierFilters({ nhom: 'spa', tt: 'xoa', thieu: 'gi', 'khu-vuc': 'x y' }, GROUPS)
    expect(hasSupplierFilters(empty)).toBe(false)
    expect(supplierFiltersHref(empty)).toBe('/admin/nha-cung-cap')
  })

  it('dials the first number', () => {
    expect(telHref('0912 345 678 / 0987 654 321')).toBe('tel:0912345678')
    expect(telHref('+84 912.345.678')).toBe('tel:+84912345678')
    expect(telHref('hỏi lễ tân')).toBeNull()
  })
})

describe('shortNameFromContract', () => {
  it.each([
    ['CÔNG TY CỔ PHẦN AN PHÚ HƯNG (KHÁCH SẠN BAMBOO SAPA)', 'Bamboo Sapa'],
    ['Công ty Cổ phần A&B Sài Gòn Nha Trang (A&B SAI GON NHA TRANG CORPORATION), giao dịch với tên Hyatt Regency Nha Trang', 'Hyatt Regency Nha Trang'],
    ['CÔNG TY CỔ PHẦN ĐẦU TƯ TÂN HOA LƯ', 'Đầu Tư Tân Hoa Lư'],
    ['CÔNG TY TNHH MỘT THÀNH VIÊN HOA TRÀ PHÚ QUỐC', 'Hoa Trà Phú Quốc'],
    ['Chi nhánh Mỹ Khê – Công ty Cổ phần Quản lý Khách sạn Nesta Việt Nam', 'Quản lý Khách sạn Nesta Việt Nam (Mỹ Khê)'],
    ['Chi nhánh Công ty TNHH Sản xuất Hàng tiêu dùng Bình Tiên tại Sapa (Bên A, đơn vị đại diện khách sạn trong hợp đồng)', 'Sản xuất Hàng tiêu dùng Bình Tiên tại Sapa'],
    ['Công ty TNHH Hà Đạt', 'Hà Đạt'],
    ['Nhà khách Cát Bà', 'Nhà khách Cát Bà'],
  ])('%s', (full, short) => expect(shortNameFromContract(full)).toBe(short))
})
