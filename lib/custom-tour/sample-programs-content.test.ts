import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { featuredPrograms, HAI_PHONG_LEAD_SLUGS, haiPhongPrograms, priceLine, programFit, programSchema, sampleProgramsContentSchema, showcasePrograms, tabGroups, visiblePrograms } from '@/lib/custom-tour/sample-programs-content'
import { sampleProgramsContentSeed as seed } from '@/lib/custom-tour/sample-programs-seed'
import { CMS_PAGES } from '@/lib/cms/page-registry'

const allText = JSON.stringify(seed)

describe('Chương trình mẫu tour đoàn (CMS key chuong-trinh-mau)', () => {
  it('seed is valid and registered for Admin', () => {
    expect(() => sampleProgramsContentSchema.parse(seed)).not.toThrow()
    expect(CMS_PAGES['chuong-trinh-mau'].path).toBe('/tour-thiet-ke/chuong-trinh-mau')
  })

  it('has the 28 programs from the owner files, unique slugs, at most 6 pinned', () => {
    expect(seed.programs).toHaveLength(28)
    expect(new Set(seed.programs.map((p) => p.slug)).size).toBe(28)
    expect(featuredPrograms(seed).length).toBeLessThanOrEqual(6)
    expect(visiblePrograms(seed).length).toBeGreaterThan(0)
  })

  it('the Hải Phòng page gets every local programme: the three lead journeys, then lengths in turn', () => {
    const local = haiPhongPrograms(seed)
    expect(local.slice(0, 3).map((p) => p.slug)).toEqual(HAI_PHONG_LEAD_SLUGS)
    expect(local.map((p) => p.days)).toEqual([1, 2, 3, 1, 2, 3, 1, 2, 3, 1, 2, 1, 2, 2])
    const hidden = { ...seed, programs: seed.programs.map((p) => ({ ...p, show: p.slug !== local[0].slug })) }
    expect(haiPhongPrograms(hidden)).toHaveLength(13)
  })

  it('random showcase gives the configured count, stable within a slot, rotates across slots', () => {
    const t = 1_800_000_000_000
    const a = showcasePrograms(seed, t).map((p) => p.slug)
    expect(a).toHaveLength(seed.showcase.count)
    expect(new Set(a).size).toBe(a.length)
    expect(showcasePrograms(seed, t + 1000).map((p) => p.slug)).toEqual(a)
    const others = [1, 2, 3, 4, 5].map((i) => showcasePrograms(seed, t + i * 600_000).map((p) => p.slug).join())
    expect(others.some((o) => o !== a.join())).toBe(true)
    expect(showcasePrograms({ ...seed, showcase: { mode: 'pinned', count: 6 } }, t).every((p) => p.featured)).toBe(true)
  })

  it('only uses image files that exist (empty = waiting for a photo)', () => {
    const images = [seed.seo.ogImage, seed.hero.image.src, ...seed.programs.flatMap((p) => [p.image.src, ...p.gallery.map((g) => g.src)])].filter(Boolean)
    for (const src of images) expect(existsSync(join(process.cwd(), 'public', src)), src).toBe(true)
  })

  it('shows no prices, flight numbers, phone numbers or meal budgets', () => {
    expect(allText).not.toMatch(/\d{1,3}(\.\d{3})+\s*(đ|vnđ|VNĐ|vnd)/i)
    expect(allText).not.toMatch(/\b\d{2,3}k\b/i)
    expect(allText).not.toMatch(/\b(VJ|VN|QH|BL)\d{3}\b/)
    expect(allText).not.toMatch(/0\d{2,3}[ .]?\d{3}[ .]?\d{3,4}/)
  })

  it('names no customer or supplier from the source files and avoids banned words', () => {
    const banned = [
      'Juraron', 'MerPerle', 'Hyatt', 'Leguda', 'Tahiti', 'Mai Sinh', 'Đông Nam Á', 'Đông Dương Logistics', 'ĐHHH', 'Hiếu Tròn', 'Mineral', 'Hoa Mộc Châu Homestay', 'Anya', 'Fleur', 'Seven Sea',
      'Windsea', 'Aquafield', 'Garrya', 'Hoàng Thao', 'Coco Jambo', 'Sailing', 'SkyLine', 'Chimi', 'Pullman', 'Sheraton', 'Nikko', 'Mercure', 'Wyndham', 'cao cấp', 'hàng đầu', 'đẳng cấp',
    ]
    for (const word of banned) expect(allText.toLowerCase(), word).not.toContain(word.toLowerCase())
  })

  it('sorts programmes into the family / company tabs, exclusive ones first', () => {
    expect(programFit(['Gia đình', 'Cơ quan – Hội nhóm'])).toBe('both')
    expect(programFit(['Cơ quan – Hội nhóm'])).toBe('company')
    expect(programFit(['Gia đình'])).toBe('family')
    expect(programFit(['Học sinh – Sinh viên'])).toBe('other')
    const tabs = seed.listing.tabs
    const [only, also] = tabGroups('company', seed.programs, tabs)
    expect([only.title, only.items.length, also.title, also.items.length]).toEqual([tabs.companyOnly, 7, tabs.alsoCompany, 20])
    expect(tabGroups('family', seed.programs, tabs).map((g) => g.title)).toEqual([tabs.alsoFamily])
    expect(tabGroups('all', seed.programs, tabs)[0].items).toHaveLength(28)
  })

  it('a time slot holds no choice or 2 to 4 of them, and price text follows the price box', () => {
    const [p] = seed.programs
    const withChoices = (n: number) => ({ ...p, itinerary: [{ title: 'Ngày 1', meals: '', steps: [{ time: '', text: 'Buổi chiều', choices: Array.from({ length: n }, (_, i) => ({ title: `Cách ${i + 1}`, text: '' })) }] }] })
    expect([0, 1, 2, 4, 5].map((n) => programSchema.safeParse(withChoices(n)).success)).toEqual([true, false, true, true, false])
    expect(seed.programs.flatMap((x) => x.itinerary.flatMap((d) => d.steps)).filter((s) => s.choices?.length).length).toBe(3)
    expect(priceLine(p, seed.listing)).toBe('Báo giá theo đoàn')
    expect(priceLine({ referencePrice: 2350000 }, seed.listing)).toBe('Tham khảo từ 2.350.000 đ/khách')
  })

  it('page copy saved before the tabs existed still loads', () => {
    const { tabs: _t, priceFromLabel: _p, priceUnit: _u, ...listing } = seed.listing
    expect(sampleProgramsContentSchema.parse({ ...seed, listing }).listing.tabs.company).toBe('Doanh nghiệp')
  })
})
