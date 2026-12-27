import { describe, expect, it, vi } from 'vitest'
import type { ActorContext } from '@/shared/auth/guards'
import { areaOptions, fromAreaCodes, toAreaCodes } from '@/lib/suppliers/areas'
import { confirmLine, depositLine, supplierContactSchema, supplierTermsSchema, zaloHref } from '@/lib/suppliers/contacts-terms'
import { describeSupplier, type SupplierLookups } from '@/lib/suppliers/describe'
import { EMPTY_SUPPLIER_FILTERS, filterSuppliers, usedAreas } from '@/lib/suppliers/directory'
import { docReminders, type SupplierDoc } from '@/lib/suppliers/documents/model'
import { FALLBACK_CATEGORIES, categoryKeyFromName, pickableCategories } from '@/lib/suppliers/groups'
import type { SupplierRepository } from '@/lib/suppliers/repository'
import type { Supplier } from '@/lib/suppliers/schema'
import { SupplierService } from '@/lib/suppliers/service'

const korea = { code: 'KR', name: 'Hàn Quốc', nameEn: 'South Korea', region: 'Đông Á', tourCode: 'HQ', aliases: ['Korea'], active: true }
const lookups: SupplierLookups = {
  categories: FALLBACK_CATEGORIES,
  provinces: [{ code: 'KH', name: 'Khánh Hòa', aliases: ['Nha Trang'] }, { code: 'HP', name: 'Hải Phòng', aliases: ['Hải Dương'] }],
  countries: [korea, { ...korea, code: 'VN', name: 'Việt Nam', nameEn: 'Vietnam', aliases: [] }],
  ready: true,
}
const make = (over: Partial<Supplier>) => describeSupplier({ id: over.code, fullName: over.code, serviceTypes: [], status: 'ACTIVE', ...over } as Supplier, lookups)
const list = [
  make({ code: 'A', serviceTypes: ['OTHER', 'GROUP_TOUR'], serviceCountries: ['KR'], provinceCode: 'HP' }),
  make({ code: 'B', serviceProvinces: ['KH'], contacts: [{ id: '1', supplierId: 'B', name: 'Lan', roleTitle: undefined, zalo: undefined, note: undefined, phone: '0900 000 002', serviceTypes: [], isPrimary: false, archived: false }] }),
  make({ code: 'C', serviceCountries: ['VN'] }),
]
const found = (over: object) => filterSuppliers(list, { ...EMPTY_SUPPLIER_FILTERS, ...over }).map((s) => s.code)

describe('supplier places', () => {
  it('names, sorts and searches groups and places, with old province names', () => {
    expect(list[0]).toMatchObject({ groupNames: ['Tour ghép', 'Khác'], provinceName: 'Hải Phòng', areaNames: ['Hàn Quốc'] })
    expect(list[2].areaNames).toEqual(['Cả nước'])
    expect(found({ q: 'han quoc' })).toEqual(['A'])
    expect(found({ q: 'nha trang' })).toEqual(['B'])
    expect(found({ q: '0900000002' })).toEqual(['B'])
  })
  it('filters by place; the whole country covers every province', () => {
    expect(found({ area: 'KR' })).toEqual(['A'])
    expect(found({ area: 'VN-KH' })).toEqual(['B', 'C'])
    expect(found({ area: 'VN-HP' })).toEqual(['A', 'C'])
    expect(usedAreas(list).sort()).toEqual(['KR', 'VN', 'VN-HP', 'VN-KH'])
  })
  it('keeps countries and provinces apart in one picker', () => {
    const areas = { serviceCountries: ['KR', 'VN'], serviceProvinces: ['HP'] }
    expect(fromAreaCodes(toAreaCodes(areas))).toEqual(areas)
    expect(areaOptions(lookups.countries, lookups.provinces).map((o) => o.code)).toEqual(['VN-KH', 'VN-HP', 'KR', 'VN'])
  })
})

describe('supplier groups', () => {
  it('makes a new fixed key', () => {
    expect(categoryKeyFromName('Đồng phục & cờ', [])).toBe('DONG_PHUC_CO')
    expect(categoryKeyFromName('Xe', ['XE'])).toBe('XE_2')
    expect(categoryKeyFromName('4G', [])).toBe('NHOM_G')
  })
  it('offers a hidden group only to a supplier that has it', () => {
    const categories = FALLBACK_CATEGORIES.map((c) => ({ ...c, active: c.key !== 'VISA' }))
    expect(pickableCategories(categories, []).some((c) => c.key === 'VISA')).toBe(false)
    expect(pickableCategories(categories, ['VISA']).some((c) => c.key === 'VISA')).toBe(true)
  })
})

describe('contacts and terms', () => {
  it('needs something to reach the contact by', () => {
    expect(supplierContactSchema.safeParse({ roleTitle: 'Kế toán', name: ' ' }).success).toBe(false)
    expect(supplierContactSchema.parse({ phone: '0900', email: '' })).toMatchObject({ phone: '0900', email: undefined, serviceTypes: [], isPrimary: false })
  })
  it('tells an empty number from zero', () => {
    const t = supplierTermsSchema.parse({ categoryKey: 'HOTEL', depositPercent: '0', balanceDaysBefore: '', confirmHours: '24' })
    expect(t).toMatchObject({ depositPercent: 0, balanceDaysBefore: undefined, confirmHours: 24 })
    expect(depositLine(t)).toBe('Không cần cọc')
    expect(depositLine({ depositPercent: 50, balanceDaysBefore: 15 })).toBe('Cọc 50%, trả đủ trước 15 ngày')
    expect(depositLine({ depositPercent: undefined, balanceDaysBefore: 7 })).toBe('Trả đủ trước 7 ngày')
    expect([confirmLine(undefined), confirmLine(0), confirmLine(24)]).toEqual(['', 'Xác nhận ngay', 'Trong 24 giờ'])
    expect(supplierTermsSchema.safeParse({ categoryKey: 'HOTEL', depositPercent: '150' }).error?.issues[0].message).toMatch(/0 đến 100/)
  })
  it('opens Zalo from a number or a group link only', () => {
    expect(zaloHref({ zalo: undefined, phone: '+84 900 000 001' })).toBe('https://zalo.me/0900000001')
    expect(zaloHref({ zalo: 'https://zalo.me/g/abc', phone: undefined })).toBe('https://zalo.me/g/abc')
    expect(zaloHref({ zalo: 'javascript:alert(1)', phone: undefined })).toBeNull()
  })
  it('reminds about a licence about to end', () => {
    const doc = { id: 'd', supplierId: 's', kind: 'LICENSE', title: 'Lữ hành', status: 'ACTIVE', links: [], newBookingsOnly: false, validTo: '2027-02-01' } as SupplierDoc
    expect(docReminders([doc], '2026-12-27')[0].text).toContain('Giấy phép')
    expect(docReminders([doc], '2026-11-01')).toEqual([])
  })
  it('saves terms only with both permissions, for a group the supplier has', async () => {
    const saveTerms = vi.fn()
    const repo = { detailsReady: true, findById: async () => ({ ...list[0], websiteId: 'w' }), saveTerms } as unknown as SupplierRepository
    const log = vi.fn()
    const actor = (...keys: string[]) => ({ userId: 'u', organizationId: 'o', permissions: new Set(keys) }) as unknown as ActorContext
    const service = new SupplierService(repo, log)
    await expect(service.saveTerms(actor('supplier.manage'), 'A', { categoryKey: 'GROUP_TOUR' }, 'r')).rejects.toThrow()
    await expect(service.saveTerms(actor('supplier.terms.read'), 'A', { categoryKey: 'GROUP_TOUR' }, 'r')).rejects.toThrow()
    const both = actor('supplier.manage', 'supplier.terms.read')
    await expect(service.saveTerms(both, 'A', { categoryKey: 'HOTEL' }, 'r')).rejects.toThrow(/chưa thuộc nhóm/)
    await service.saveTerms(both, 'A', { categoryKey: 'GROUP_TOUR', depositPercent: 50 }, 'r')
    expect(saveTerms).toHaveBeenCalledOnce()
    expect(log).toHaveBeenCalledOnce()
  })
})
