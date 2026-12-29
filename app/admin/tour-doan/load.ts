import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { isMissingProgramsTable, mapAdminProgram, PROGRAM_ADMIN_COLUMNS, readProgramRows, type ProgramAdminRecord } from '@/lib/custom-tour/programs-store'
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
