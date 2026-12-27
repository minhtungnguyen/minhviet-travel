import 'server-only'
import { loadEditorState } from '@/app/admin/noi-dung/load'
import { getCmsPageContent } from '@/lib/cms/page-content'
import type { SampleProgramsContent } from '@/lib/custom-tour/sample-programs-content'

export const PROGRAMS_PAGE_KEY = 'chuong-trinh-mau'

/** `stored` = latest version in Admin (draft included), `live` = what visitors see. */
export async function loadProgramAdmin() {
  const [state, live] = await Promise.all([loadEditorState(PROGRAMS_PAGE_KEY), getCmsPageContent(PROGRAMS_PAGE_KEY)])
  return { stored: state.content as SampleProgramsContent, live }
}
