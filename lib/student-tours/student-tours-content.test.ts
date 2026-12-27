import { existsSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { applyContentOverrides } from '@/lib/cms/page-overrides'
import { CMS_PAGES } from '@/lib/cms/page-registry'
import { programsByLevel, publishedProgramCount, studentToursContentSchema } from '@/lib/student-tours/student-tours-content'
import { studentToursContentSeed as seed } from '@/lib/student-tours/student-tours-seed'
import { findStudentProgram } from '@/lib/student-tours/find-program'

const allText = JSON.stringify(seed)

describe('Tour học sinh, sinh viên: nội dung mẫu', () => {
  it('hợp lệ với schema và đã đăng ký trong Admin → Nội dung trang', () => {
    expect(() => studentToursContentSchema.parse(seed)).not.toThrow()
    const def = CMS_PAGES['tour-hoc-sinh-sinh-vien']
    expect(def.path).toBe('/tour-hoc-sinh-sinh-vien')
    expect(def.seed).toBe(seed)
  })

  it('đi từ tiểu học đến đại học theo đúng thứ tự', () => {
    expect(seed.levels.items.map((l) => l.id)).toEqual(['tieu-hoc', 'thcs', 'thpt', 'dai-hoc'])
  })

  it('mỗi mạch trên bản đồ có đúng một số cho mỗi chặng', () => {
    for (const line of seed.journey.lines) expect(line.intensity).toHaveLength(seed.levels.items.length)
  })

  it('hướng nghiệp và STEM đậm dần khi học sinh lớn lên', () => {
    for (const tone of ['career', 'stem'] as const) {
      const v = seed.journey.lines.find((l) => l.tone === tone)!.intensity
      expect([...v].sort((a, b) => a - b)).toEqual(v)
    }
  })

  it('mọi chương trình thuộc một chặng có thật, đường dẫn không trùng', () => {
    const ids = new Set(seed.levels.items.map((l) => l.id))
    const slugs = seed.programs.items.map((p) => p.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
    for (const p of seed.programs.items) expect(ids.has(p.level)).toBe(true)
    expect(publishedProgramCount(seed)).toBe(seed.programs.items.length)
  })

  it('mỗi thẻ ảnh có ảnh bìa riêng, không trùng nhau (owner 21/12: không để một màu)', () => {
    const covers = seed.programs.items.filter((p) => p.featured && p.coverKind !== 'none').map((p) => p.cover.src)
    expect(new Set(covers).size).toBe(covers.length)
  })

  it('khối cam kết: tắt ảnh trong Admin thì ảnh mẫu không hiện lại, sửa một ô vẫn giữ các ô khác', () => {
    const { content, rejected } = applyContentOverrides(studentToursContentSchema, seed, [
      { sectionKey: 'safety', blocks: [{ config: { pledge: { showPhoto: false } } }] },
    ])
    expect(rejected).toEqual([])
    expect(content.safety.pledge).toEqual({ ...seed.safety.pledge, showPhoto: false })
  })

  it('mọi ảnh và tờ giới thiệu trỏ tới file có thật trong public/', () => {
    const srcs = new Set<string>()
    const add = (s: string) => s && s.startsWith('/') && srcs.add(s)
    seed.hero.images.forEach((i) => add(i.src))
    seed.gallery.images.forEach((i) => add(i.src))
    add(seed.seo.ogImage)
    add(seed.safety.pledge.photo.src)
    for (const p of seed.programs.items) {
      add(p.cover.src)
      add(p.posterUrl)
      p.gallery.forEach((g) => add(g.src))
    }
    for (const s of srcs) expect(existsSync(path.join(process.cwd(), 'public', s)), s).toBe(true)
  })

  it('không hiện giá, không câu chưa có căn cứ, không tên trường hay đơn vị chưa xác nhận', () => {
    for (const banned of ['tuyệt đối', '100%', 'cao cấp', 'VNĐ', 'FPT', 'Nguyễn Văn Tố', '3A10', '6A6', '8C8', '384 Lạch Tray', 'độc quyền']) {
      expect(allText, banned).not.toContain(banned)
    }
    expect(allText).not.toMatch(/\d+[.,]?\d*\s*(triệu|tr|đ)\b/)
  })

  it('ảnh minh họa luôn có chữ "minh họa" trong mô tả ảnh', () => {
    for (const p of seed.programs.items) {
      if (p.coverKind === 'illustration') expect(p.cover.alt).toContain('minh họa')
    }
  })

  it('chặng đại học chưa có chương trình thì hiện ô "sắp ra mắt"', () => {
    const dh = programsByLevel(seed).find((l) => l.level.id === 'dai-hoc')!
    expect(dh.total).toBe(0)
    expect(dh.level.comingSoon.length).toBeGreaterThan(0)
  })

  it('tìm chương trình theo đường dẫn; tắt thì không thấy', () => {
    expect(findStudentProgram(seed, 'co-loa-den-soc')?.level.id).toBe('thcs')
    const off = { ...seed, programs: { items: seed.programs.items.map((p) => ({ ...p, published: p.slug !== 'co-loa-den-soc' })) } }
    expect(findStudentProgram(off, 'co-loa-den-soc')).toBeNull()
    expect(findStudentProgram(seed, 'khong-co')).toBeNull()
  })

  it('báo lỗi khi trùng đường dẫn hoặc thiếu ảnh bìa', () => {
    const [a] = seed.programs.items
    const dup = studentToursContentSchema.shape.programs.safeParse({ items: [a, a] })
    expect(dup.success).toBe(false)
    const noCover = studentToursContentSchema.shape.programs.safeParse({ items: [{ ...a, cover: { src: '', alt: 'x' } }] })
    expect(noCover.success).toBe(false)
  })
})
