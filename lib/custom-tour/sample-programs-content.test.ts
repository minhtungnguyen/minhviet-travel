import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { featuredPrograms, sampleProgramsContentSchema, visiblePrograms } from '@/lib/custom-tour/sample-programs-content'
import { sampleProgramsContentSeed as seed } from '@/lib/custom-tour/sample-programs-seed'
import { CMS_PAGES } from '@/lib/cms/page-registry'

const allText = JSON.stringify(seed)

describe('Chương trình mẫu tour đoàn (CMS key chuong-trinh-mau)', () => {
  it('seed is valid and registered for Admin', () => {
    expect(() => sampleProgramsContentSchema.parse(seed)).not.toThrow()
    expect(CMS_PAGES['chuong-trinh-mau'].path).toBe('/tour-thiet-ke/chuong-trinh-mau')
  })

  it('has the 22 programs from the owner files, unique slugs, at most 6 pinned', () => {
    expect(seed.programs).toHaveLength(22)
    expect(new Set(seed.programs.map((p) => p.slug)).size).toBe(22)
    expect(featuredPrograms(seed).length).toBeLessThanOrEqual(6)
    expect(visiblePrograms(seed).length).toBeGreaterThan(0)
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
      'Windsea', 'Aquafield', 'Garrya', 'Hoàng Thao', 'Coco Jambo', 'Sailing', 'SkyLine', 'Chimi', 'cao cấp', 'hàng đầu',
    ]
    for (const word of banned) expect(allText.toLowerCase(), word).not.toContain(word.toLowerCase())
  })
})
