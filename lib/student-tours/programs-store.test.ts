import { describe, expect, it } from 'vitest'
import { studentPrograms } from '@/lib/student-tours/programs-store'
import { blankStudentProgram, copyOfStudentProgram } from '@/lib/student-tours/program-forms'
import { programsByLevel, studentProgramFormSchema } from '@/lib/student-tours/student-tours-content'
import { studentToursContentSeed as seed } from '@/lib/student-tours/student-tours-seed'

const items = seed.programs.items
const rowOf = (p: (typeof items)[number]) => ({ id: p.slug, slug: p.slug, position: 1, is_visible: p.published, is_featured: p.featured, content: studentPrograms.contentOf(p), draft: studentPrograms.contentOf(p), draft_version: 1, client_name: 'Trường thật' })

describe('bảng chương trình học sinh', () => {
  it('every programme goes into a row and comes back the same, so the page does not change', () => {
    const back = items.map((p) => studentPrograms.mapPublic(rowOf(p))!)
    expect(back).toEqual(items)
    expect(programsByLevel({ ...seed, programs: { items: back } })).toEqual(programsByLevel(seed))
  })

  it('the website copy never holds the school, the address or the switches', () => {
    const json = JSON.stringify(studentPrograms.mapPublic(rowOf(items[0])))
    expect(json).not.toContain('Trường thật')
    expect(Object.keys(studentPrograms.contentOf(items[0]))).not.toEqual(expect.arrayContaining(['slug']))
    expect(studentPrograms.mapPublic({ ...rowOf(items[0]), is_visible: false })).toBeNull()
  })

  it('a blank form is not saved; a cover is needed unless "chưa có ảnh"', () => {
    expect(studentProgramFormSchema.safeParse({ ...blankStudentProgram(''), slug: 'x' }).success).toBe(false)
    const bare = { ...items[0], cover: { src: '', alt: 'x' } }
    expect(studentProgramFormSchema.safeParse(bare).error?.issues[0].path).toEqual(['cover', 'src'])
    expect(studentProgramFormSchema.safeParse({ ...bare, coverKind: 'none' }).success).toBe(true)
    expect(copyOfStudentProgram(items[0])).toMatchObject({ slug: '', published: false, featured: false })
  })
})
