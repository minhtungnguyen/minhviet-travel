import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { missingBuiltIns } from '@/lib/custom-tour/program-ops'
import { sampleProgramsSeed } from '@/lib/custom-tour/sample-programs-seed'
import { isMissingProgramsTable, mapAdminProgram, PROGRAM_ADMIN_COLUMNS, PROGRAMS_TABLE, readProgramRows, type ProgramAdminRecord } from '@/lib/custom-tour/programs-store'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'

/** Session client: row-level security decides what this person may read or change. */
export async function programsClient() {
  return (await getServerSupabaseClient()) as unknown as SupabaseClient
}

/** `ready: false` = SQL 0078 has not been run on this database yet. */
export async function loadProgramAdmin(): Promise<{ ready: boolean; programs: ProgramAdminRecord[] }> {
  try {
    const rows = await readProgramRows(await programsClient(), cmsWebsiteId(), PROGRAM_ADMIN_COLUMNS)
    return { ready: true, programs: rows.map(mapAdminProgram).filter((p): p is ProgramAdminRecord => p !== null) }
  } catch (error) {
    if (isMissingProgramsTable(error as { code?: string })) return { ready: false, programs: [] }
    throw new Error((error as { message?: string })?.message ?? 'Không đọc được danh sách chương trình.')
  }
}

/** How many built-in programmes were added to the code after this table was filled. */
export async function countMissingBuiltIns(): Promise<number> {
  const { data, error } = await (await programsClient()).from(PROGRAMS_TABLE).select('slug').eq('website_id', cmsWebsiteId())
  return error || !data ? 0 : missingBuiltIns(sampleProgramsSeed, data.map((r) => String(r.slug))).length
}
