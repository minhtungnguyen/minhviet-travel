import { programTable } from '@/lib/programs/program-table'
import { studentProgramContentSchema, type StudentProgram, type StudentProgramContent } from '@/lib/student-tours/student-tours-content'

/** Rows of `student_tour_programs` (migration 0080). How a row works: lib/programs/program-table.ts. */
export const studentPrograms = programTable<StudentProgram, StudentProgramContent>({
  table: 'student_tour_programs',
  contentSchema: studentProgramContentSchema,
  toProgram: (content, row) => ({ ...content, slug: row.slug, published: row.visible, featured: row.featured }),
})

export const LOAD_STUDENT_PROGRAMS_FIRST = 'Hãy bấm "Nạp chương trình" ở trang Tour học sinh, sinh viên trước, rồi mới thêm chương trình mới.'
