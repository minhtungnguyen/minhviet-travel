import 'server-only'
import { cache } from 'react'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { customTourPrograms } from '@/lib/custom-tour/programs-store'
import type { SampleProgramsContent } from '@/lib/custom-tour/sample-programs-content'
import { publishedPrograms } from '@/lib/programs/public'

/**
 * Page copy (Nội dung trang → "Chương trình mẫu tour đoàn") + the programmes
 * on the web (Admin → Tour đoàn thiết kế riêng). Every public reader uses this.
 */
export const getSamplePrograms = cache(async (): Promise<SampleProgramsContent> => {
  const [page, programs] = await Promise.all([getCmsPageContent('chuong-trinh-mau'), publishedPrograms(customTourPrograms, 'custom-tours')])
  return programs ? { ...page, programs } : page
})
