import { describe, expect, it } from 'vitest'
import { studentToursContentSchema } from '@/lib/student-tours/student-tours-content'
import { studentToursContentSeed } from '@/lib/student-tours/student-tours-seed'
import { buildLetterModel, contentsWithCount, shortSummary } from '@/lib/student-tours/letter/model'

const site = { legalName: 'Công ty', address: 'Hải Phòng', hotline: '0934 368 132', email: 'a@b.vn', website: 'minhviettravel.com' }
const content = studentToursContentSchema.parse(studentToursContentSeed)

describe('thư ngỏ nhà trường', () => {
  it('lists every published program once, grouped by level', () => {
    const m = buildLetterModel(content, site)
    const total = m.levels.reduce((n, l) => n + l.programs.length, 0)
    expect(total).toBe(m.programCount)
    expect(m.levels.every((l) => l.programs.length > 0)).toBe(true)
  })

  it('never uses illustration covers as thumbnails', () => {
    const m = buildLetterModel(content, site)
    const illustrated = content.programs.items.filter((p) => p.coverKind !== 'real').map((p) => p.title)
    const thumbs = m.levels.flatMap((l) => l.programs).filter((p) => illustrated.includes(p.title) && p.thumb)
    expect(thumbs).toEqual([])
  })

  it('makes no unverified claims (owner 22/12: phương án A)', () => {
    const text = JSON.stringify(buildLetterModel(content, site)).toLowerCase()
    for (const banned of ['tuyệt đối', '100%', '1+1', '100.000.000', 'hàng đầu', 'cao cấp', 'độc quyền']) {
      expect(text).not.toContain(banned)
    }
  })

  it('fills {n} and shortens long summaries at a word boundary', () => {
    expect(contentsWithCount(['Danh mục {n} chương trình'], 21)).toEqual(['Danh mục 21 chương trình'])
    const s = shortSummary('một hai ba bốn năm sáu bảy tám chín mười '.repeat(10), 50)
    expect(s.length).toBeLessThanOrEqual(51)
    expect(s.endsWith('…')).toBe(true)
  })
})
