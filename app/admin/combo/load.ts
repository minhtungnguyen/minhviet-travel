import 'server-only'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import type { ActorContext } from '@/shared/auth/guards'
import { ComboAdminRepository } from '@/lib/scheduled-combos/admin-repository'
import { SheetSyncStore } from '@/lib/scheduled-combos/sheet-sync-store'
import { ScheduledComboService } from '@/lib/scheduled-combos/service'
import { SupplierRepository } from '@/lib/suppliers/repository'
import { SupplierService } from '@/lib/suppliers/service'

export type SupplierPick = { id: string; label: string }

/** Session client + service + main website, shared by the pages of Admin → Combo du lịch. */
export async function loadComboAdmin() {
  const client = await getServerSupabaseClient()
  const { data } = await client.from('websites').select('id, domain').is('deleted_at', null).order('created_at')
  const websiteId = data?.find((w) => w.domain === 'minhviettravel.com')?.id ?? data?.[0]?.id
  const repo = new ComboAdminRepository(client)
  return { websiteId, ready: await repo.ready(), service: new ScheduledComboService(repo, client, recordAuditLog, new SheetSyncStore(client)) }
}

/** null = this person may not see suppliers. */
export async function loadSupplierPicks(actor: ActorContext, websiteId: string): Promise<SupplierPick[] | null> {
  if (!SupplierService.canPick(actor)) return null
  const list = (await new SupplierRepository(await getServerSupabaseClient()).list(websiteId)) ?? []
  return list.filter((s) => s.status === 'ACTIVE').map((s) => ({ id: s.id, label: `${s.code} · ${s.shortName || s.fullName}` }))
}
