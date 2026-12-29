import 'server-only'
import { revalidatePath } from 'next/cache'
import { customTourPrograms, LOAD_BUILT_INS_FIRST } from '@/lib/custom-tour/programs-store'
import { sampleProgramsSeed } from '@/lib/custom-tour/sample-programs-seed'
import { programSchema, SAMPLE_PROGRAMS_ADMIN_PATH, SAMPLE_PROGRAMS_PATH } from '@/lib/custom-tour/sample-programs-content'
import { programAdmin } from '@/lib/programs/admin'
import { expirePublicData } from '@/shared/cache/public-data'

/** Admin → Tour đoàn thiết kế riêng: its table, rules and words. The work itself: lib/programs/admin.ts. */
export const customTourAdmin = programAdmin({
  store: customTourPrograms,
  schema: programSchema,
  adminPath: SAMPLE_PROGRAMS_ADMIN_PATH,
  missingSql: 'SQL 0078',
  loadFirst: LOAD_BUILT_INS_FIRST,
  auditType: 'custom_tour_program',
  refreshWebsite() {
    expirePublicData('custom-tours')
    revalidatePath(SAMPLE_PROGRAMS_PATH, 'layout')
    revalidatePath('/tour-thiet-ke')
    revalidatePath('/kham-pha-hai-phong')
    revalidatePath('/sitemap.xml')
  },
  onWebNow: async () => sampleProgramsSeed,
  builtIn: sampleProgramsSeed,
  flags: (p) => ({ visible: p.show, featured: p.featured }),
})
