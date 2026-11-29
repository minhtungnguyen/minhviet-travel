import 'server-only'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { ShowroomService } from '@/modules/showroom/application/showroom.service'
import { ShowroomRepository } from '@/modules/showroom/infrastructure/showroom.repository'

/** Shared by the admin showroom pages: session client + service + the website list. */
export async function loadShowroomAdmin(websiteIdParam?: string) {
  const supabase = await getServerSupabaseClient()
  const { data: websites } = await supabase.from('websites').select('id, name, domain').is('deleted_at', null).order('created_at')
  const websiteId = websiteIdParam ?? websites?.find((w) => w.domain === 'minhviettravel.com')?.id ?? websites?.[0]?.id
  const service = new ShowroomService(new ShowroomRepository(supabase), supabase, recordAuditLog)
  return { service, websites: websites ?? [], websiteId }
}

/** True when the error means "the showroom tables are not on this database yet". */
export function isMissingTable(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  return /unexpected database error|does not exist|schema cache/i.test(message)
}
