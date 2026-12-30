import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { hasPermission, type ActorContext } from '@/shared/auth/guards'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import type { ImportSource } from '@/lib/ai-import/job-model'
import { refreshTourSeats } from '@/lib/supplier-sheets/run'
import { linkedProgram } from '@/lib/supplier-sheets/seats'
import { PriceSheetStore } from '@/lib/supplier-sheets/store'
import { GROUP_PERMISSION } from '@/lib/supplier-sheets/telegram-group'

/**
 * A tour made from a file in the table follows that row from the start, so
 * seats, new dates and prices come by themselves. Never throws: the tour is
 * already saved. Returns a sentence for the reviewer.
 */
export async function linkImportedTour(client: SupabaseClient, actor: ActorContext, websiteId: string, tour: { id: string; dates: string[]; alone: boolean }, source: ImportSource, requestId: string): Promise<string> {
  const byHand = 'Nối tour với bảng ở trang Nhà cung cấp.'
  if (!hasPermission(actor, GROUP_PERMISSION)) return `Chưa nối tour với bảng nhà cung cấp vì bạn chưa có quyền sửa giá vốn. ${byHand}`
  // A file with several tours: only the ones that leave on this row's days belong to it.
  if (!tour.alone && !source.departures.some((d) => tour.dates.includes(d.date))) return `Tour không trùng ngày nào với dòng trong bảng nên chưa nối. ${byHand}`
  const tourId = tour.id
  try {
    const store = new PriceSheetStore(client)
    const [sheet, links] = await Promise.all([store.byId(source.priceSheetId), store.tourLinks({ tourId })])
    if (!links) return ''
    if (links.length) return links[0].programKey === source.programKey && links[0].programTab === source.programTab ? '' : 'Tour đã theo một dòng khác trong bảng nên giữ nguyên.'
    const programs = sheet?.programs ?? []
    // The table may have been read again since: a renamed row still holds the same file.
    const program = linkedProgram(source, programs) ?? programs.find((p) => p.links.includes(source.link))
    if (!program) return `Dòng này không còn trong bảng nhà cung cấp nên chưa nối. ${byHand}`
    await store.linkTour(tourId, { priceSheetId: source.priceSheetId, programKey: program.key, programTab: program.tab, programName: program.name })
    await refreshTourSeats(websiteId, tourId)
    await recordAuditLog({ actorUserId: actor.userId, organizationId: actor.organizationId, websiteId, action: 'group_tour.seats.linked', entityType: 'group_tour', entityId: tourId, requestId, source: 'admin-ui', reason: `AI Import: ${program.name}`.slice(0, 200) })
    return 'Đã nối tour với bảng nhà cung cấp.'
  } catch (error) {
    return `Chưa nối được tour với bảng nhà cung cấp (${error instanceof Error ? error.message : 'lỗi không rõ'}). ${byHand}`
  }
}
