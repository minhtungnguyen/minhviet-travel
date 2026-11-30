import 'server-only'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { GroupTourService } from '@/modules/group-tours/application/group-tour.service'
import { GroupTourRepository } from '@/modules/group-tours/infrastructure/group-tour.repository'

/** Shared by the admin tour ghép pages: session client + service + the main website. */
export async function loadGroupTourAdmin(websiteIdParam?: string) {
  const supabase = await getServerSupabaseClient()
  const { data: websites } = await supabase.from('websites').select('id, name, domain').is('deleted_at', null).order('created_at')
  const websiteId = websiteIdParam ?? websites?.find((w) => w.domain === 'minhviettravel.com')?.id ?? websites?.[0]?.id
  const service = new GroupTourService(new GroupTourRepository(supabase), supabase, recordAuditLog)
  return { service, websites: websites ?? [], websiteId }
}

/** True when the error means "the group_tours tables are not on this database yet". */
export function isMissingTable(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  return /unexpected database error|does not exist|schema cache/i.test(message)
}
