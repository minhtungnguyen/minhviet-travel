import 'server-only'
import { SITE_URL } from '@/constants/seo'
import { sendHtml } from '@/lib/ai-marketing/telegram/bot'
import { getGroupTour } from '@/lib/group-tours/repository'
import { todayInVietnam } from '@/lib/group-tours/derive'
import { productRefFromPath } from '@/lib/product-tags/product-ref'
import { mustAsk, reminderDue, resultTelegram, taskTelegram, type SeatRequest } from '@/lib/seat-requests/model'
import { SeatRequestStore } from '@/lib/seat-requests/store'
import { linkedGroup } from '@/lib/supplier-sheets/telegram-group'
import { getTelegramConfig, sendTelegramMessage } from '@/lib/telegram'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'

/**
 * Telegram side of "hỏi chỗ". The task names the supplier, so it goes to the
 * group "Nhắc lịch nhà cung cấp"; sales roles may not see suppliers. Without
 * that group it rings in the sales group, without the supplier's name.
 */
export async function tellTask(websiteId: string, request: SeatRequest, late = false): Promise<boolean> {
  const group = await linkedGroup(websiteId)
  if (group) {
    await sendHtml(group.chatId, taskTelegram(request, request.supplierName, SITE_URL, late))
    return true
  }
  const sales = getTelegramConfig()
  if (!sales) return false
  await sendTelegramMessage(sales, taskTelegram(request, undefined, SITE_URL, late))
  return true
}

/** Sales call the customers back, so the answer goes to them. Nobody asked = nothing to say. */
export async function tellResult(request: SeatRequest): Promise<void> {
  const sales = getTelegramConfig()
  if (!sales || !request.customers.length) return
  const names = Object.values(await new SeatRequestStore(getAdminSupabaseClient()).customerNames(request.customers.map((c) => c.id)))
  await sendTelegramMessage(sales, resultTelegram(request, names, SITE_URL))
}

/** A customer picked a date with unknown seats: one task per tour and date. Never throws, the lead is already saved. */
export async function askSeatsForLead(websiteId: string, lead: { pageUrl?: string; departureDate?: unknown; groupSize?: unknown }, submissionId: string | undefined): Promise<void> {
  try {
    const ref = productRefFromPath(lead.pageUrl)
    const date = typeof lead.departureDate === 'string' ? lead.departureDate : ''
    if (!submissionId || !date || (ref?.type !== 'group_tour_international' && ref?.type !== 'group_tour_domestic')) return
    const found = await getGroupTour(ref.type === 'group_tour_international' ? 'INTERNATIONAL' : 'DOMESTIC', ref.key)
    if (!found || found.source !== 'database' || !mustAsk(found.tour, date, todayInVietnam())) return
    const store = new SeatRequestStore(getAdminSupabaseClient())
    const customer = { id: submissionId, at: new Date().toISOString(), ...(typeof lead.groupSize === 'string' && lead.groupSize && { guests: lead.groupSize.slice(0, 60) }) }
    const created = await store.create(found.tour.id, date, [customer])
    if (created) await tellTask(websiteId, created)
    else await store.addCustomer(found.tour.id, date, customer)
  } catch (error) {
    console.error('[hoi-cho] could not create the task for a lead', error instanceof Error ? error.message : error)
  }
}

/** Called every 15 minutes. Marked only after the message went out, so a Telegram outage tries again. */
export async function remindSeatRequests(websiteId: string, now: Date): Promise<number> {
  const store = new SeatRequestStore(getAdminSupabaseClient())
  let sent = 0
  for (const request of (await store.notReminded(websiteId, todayInVietnam())) ?? []) {
    if (!reminderDue(request, now) || !(await tellTask(websiteId, request, true))) continue
    await store.markReminded(request.id, now.toISOString())
    sent++
  }
  return sent
}
