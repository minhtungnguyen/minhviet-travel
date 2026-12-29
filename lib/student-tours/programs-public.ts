import 'server-only'
import { cache } from 'react'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { publishedPrograms } from '@/lib/programs/public'
import { studentPrograms } from '@/lib/student-tours/programs-store'
import type { StudentToursContent } from '@/lib/student-tours/student-tours-content'

/**
 * Page copy (Nội dung trang → "Tour học sinh, sinh viên") + the programmes on
 * the web (Admin → Tour học sinh, sinh viên). Every public reader uses this.
 * While the table is empty, the programmes last published in the CMS page show.
 */
export const getStudentTours = cache(async (): Promise<StudentToursContent> => {
  const [page, items] = await Promise.all([getCmsPageContent('tour-hoc-sinh-sinh-vien'), publishedPrograms(studentPrograms, 'student-tours')])
  return items ? { ...page, programs: { items } } : page
})
