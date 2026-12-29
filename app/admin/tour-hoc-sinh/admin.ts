import 'server-only'
import { revalidatePath } from 'next/cache'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { programAdmin } from '@/lib/programs/admin'
import { LOAD_STUDENT_PROGRAMS_FIRST, studentPrograms } from '@/lib/student-tours/programs-store'
import { STUDENT_PROGRAMS_ADMIN_PATH, STUDENT_TOURS_PATH, studentProgramFormSchema } from '@/lib/student-tours/student-tours-content'
import { studentToursContentSeed } from '@/lib/student-tours/student-tours-seed'
import { expirePublicData } from '@/shared/cache/public-data'

/** Admin → Tour học sinh, sinh viên: its table, rules and words. The work itself: lib/programs/admin.ts. */
export const studentTourAdmin = programAdmin({
  store: studentPrograms,
  schema: studentProgramFormSchema,
  adminPath: STUDENT_PROGRAMS_ADMIN_PATH,
  missingSql: 'SQL 0080',
  loadFirst: LOAD_STUDENT_PROGRAMS_FIRST,
  auditType: 'student_tour_program',
  refreshWebsite() {
    expirePublicData('student-tours')
    revalidatePath(STUDENT_TOURS_PATH, 'layout')
    revalidatePath('/sitemap.xml')
  },
  // Not the list in the code: staff already edited these in Nội dung trang.
  onWebNow: async () => (await getCmsPageContent('tour-hoc-sinh-sinh-vien')).programs.items,
  builtIn: studentToursContentSeed.programs.items,
  flags: (p) => ({ visible: p.published, featured: p.featured }),
  group: (p) => p.level,
})
