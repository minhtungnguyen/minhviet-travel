import 'server-only'
import { SITE_URL } from '@/constants/seo'
import { readWorkbookAsShown } from '@/lib/ai-import/xlsx'
import { sendHtml } from '@/lib/ai-marketing/telegram/bot'
import { downloadDocHtml, downloadSharePointFile, downloadSheetFile } from '@/lib/google-sheets/download'
import { todayInVietnam } from '@/lib/group-tours/derive'
import { expirePublicData } from '@/shared/cache/public-data'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'
import { diffPrograms, looksHalfDone } from '@/lib/supplier-sheets/diff'
import { changeMessages, readErrorMessage, reminderMessages, waitingMessages } from '@/lib/supplier-sheets/messages'
import type { PriceSheet, SheetProgram } from '@/lib/supplier-sheets/model'
import { parseSupplierSheets } from '@/lib/supplier-sheets/parse'
import { docHtmlToText, parseTextList } from '@/lib/supplier-sheets/text-list'
import { dueReminders, runningOut } from '@/lib/supplier-sheets/reminders'
import { reviewCosts, reviewTour } from '@/lib/supplier-sheets/review'
import { droppedDates, followedProgram, followLinks, seatRows, type TourSheetLink } from '@/lib/supplier-sheets/seats'
import { PriceSheetStore } from '@/lib/supplier-sheets/store'
import { linkedGroup } from '@/lib/supplier-sheets/telegram-group'

/** News that could not be sent (no group yet, Telegram down) is tried again this long. */
const RESEND_MS = 14 * 86_400_000
const REPEAT_ALERT_MS = 3 * 86_400_000
const HALF_DONE = 'Bảng mất hơn nửa số chương trình so với lần trước, có thể nhà cung cấp đang sửa dở. Hệ thống giữ bản cũ và đọc lại vào ngày mai.'

const profileUrl = (supplierId: string) => `${SITE_URL}/admin/nha-cung-cap/${supplierId}`
const message = (e: unknown) => (e instanceof Error ? e.message : 'Lỗi không rõ')

export type SheetOutcome = { id: string; ok: boolean; changes: number; error?: string }

/**
 * What the website should know about one tour's dates. A text list has no seat
 * numbers, but a date (or the whole tour) that left it is closed until a
 * person decides (owner 31/12/2026).
 */
async function rowsFor(store: PriceSheetStore, sheet: Pick<PriceSheet, 'sourceType'>, link: TourSheetLink, programs: SheetProgram[], today: string, at: string) {
  const program = followedProgram(link, programs)
  const rows = seatRows(program, today, at)
  if (sheet.sourceType !== 'DOC') return rows
  const tour = (await store.linkedTours({ tourId: link.tourId }))?.[0]
  return tour ? [...rows, ...droppedDates(program, tour, today, at)] : rows
}

/** Seats of the linked tours. The reading itself is already kept: a failure here waits for the next one. */
async function refreshSeats(store: PriceSheetStore, sheet: PriceSheet, before: SheetProgram[] | undefined, programs: SheetProgram[], today: string, at: string) {
  try {
    const links = await store.tourLinks({ sheetIds: [sheet.id] })
    if (!links?.length) return
    for (const [i, link] of followLinks(links, before, programs).entries()) {
      if (link !== links[i] && JSON.stringify(link) !== JSON.stringify(links[i])) await store.linkTour(link.tourId, link)
      await store.saveSeats(link.tourId, await rowsFor(store, sheet, link, programs, today, at))
    }
    expirePublicData('group-tours')
  } catch (e) {
    console.error('[nhac-lich-ncc] seats not saved', sheet.id, message(e))
  }
}

/** Right after a person links a tour to a programme, or ends it. */
export async function refreshTourSeats(websiteId: string, tourId: string) {
  const store = new PriceSheetStore(getAdminSupabaseClient())
  const [link] = (await store.tourLinks({ tourId })) ?? []
  const sheet = link && (await store.list({ websiteId }))?.find((s) => s.id === link.priceSheetId)
  const rows = sheet?.programs && sheet.checkedAt ? await rowsFor(store, sheet, link, sheet.programs, todayInVietnam(), sheet.checkedAt) : []
  await store.saveSeats(tourId, rows)
  expirePublicData('group-tours')
  return rows
}

/** Reads one sheet, compares it with the last reading and keeps the result. Never writes to the sheet or the website. */
async function readOne(store: PriceSheetStore, sheet: PriceSheet, today: string): Promise<SheetOutcome> {
  try {
    const before = sheet.programs
    const reading =
      sheet.sourceType === 'DOC'
        ? parseTextList(docHtmlToText(await downloadDocHtml(sheet.sheetId)), today)
        : parseSupplierSheets(await readWorkbookAsShown(await (sheet.sheetId.startsWith('https://') ? downloadSharePointFile : downloadSheetFile)(sheet.sheetId)), today, before, sheet.skippedTabs)
    if (!reading.ok) throw new Error(reading.error)
    // Seen twice in a row = the supplier really did cut the table.
    if (before && sheet.error !== HALF_DONE && looksHalfDone(before, reading.programs, today)) throw new Error(HALF_DONE)
    const at = new Date().toISOString()
    // The first reading is the starting point, not news.
    const changes = before ? diffPrograms(before, reading.programs, today) : []
    if (before && !changes.length && JSON.stringify([before, sheet.tabs]) === JSON.stringify([reading.programs, reading.tabs])) await store.saveChecked(sheet, at)
    else await store.saveReading(sheet, reading.programs, changes, reading.tabs, at)
    await refreshSeats(store, sheet, before, reading.programs, today, at)
    return { id: sheet.id, ok: true, changes: changes.length }
  } catch (e) {
    const error = message(e)
    console.error('[nhac-lich-ncc] read failed', sheet.id, error)
    await store.saveError(sheet, error).catch((x) => console.error('[nhac-lich-ncc] could not record the failure', message(x)))
    return { id: sheet.id, ok: false, changes: 0, error }
  }
}

/** Sends one job's messages; true only when every part went out. */
async function send(chatId: number, parts: string[]): Promise<boolean> {
  try {
    for (const part of parts) await sendHtml(chatId, part)
    return true
  } catch (e) {
    console.error('[nhac-lich-ncc] telegram failed', message(e))
    return false
  }
}

/** What a person still has to approve. The other messages are already out: a failure here waits for tomorrow. */
async function deliverWaiting(store: PriceSheetStore, websiteId: string, chatId: number, sheets: PriceSheet[], today: string): Promise<number> {
  try {
    const waiting = ((await store.linkedTours({ websiteId })) ?? []).map((t) => {
      const program = followedProgram(t.link, sheets.find((s) => s.id === t.link.priceSheetId)?.programs ?? [])
      return { name: t.name, ...reviewTour(t, program, t.kept, today), costs: reviewCosts(t, program, today) }
    })
    const parts = waitingMessages(waiting, SITE_URL)
    return parts.length && (await send(chatId, parts)) ? 1 : 0
  } catch (e) {
    console.error('[nhac-lich-ncc] waiting list failed', message(e))
    return 0
  }
}

/** Everything still unsaid goes to the group "Nhắc lịch nhà cung cấp". Com is in there, so there is no fallback to another group. */
async function deliver(store: PriceSheetStore, websiteId: string, today: string, reminders: boolean): Promise<{ linked: boolean; sent: number }> {
  const group = await linkedGroup(websiteId)
  if (!group) return { linked: false, sent: 0 }
  const [sheets, names, unsent] = await Promise.all([store.list({ websiteId }), store.supplierNames(websiteId), store.unsent(websiteId, new Date(Date.now() - RESEND_MS).toISOString())])
  let sent = 0
  for (const row of unsent) {
    const sheet = sheets?.find((s) => s.id === row.priceSheetId)
    if (!sheet || !(await send(group.chatId, changeMessages(names[sheet.supplierId] ?? '', row.changes, today, profileUrl(sheet.supplierId))))) continue
    await store.markSent(row.id, new Date().toISOString())
    sent++
  }
  if (reminders) {
    const due = dueReminders(runningOut(await store.webTours(websiteId), sheets ?? [], names, today), await store.sentReminders(websiteId, today))
    if (due.length && (await send(group.chatId, reminderMessages(due, SITE_URL)))) {
      await store.markReminded(websiteId, due)
      sent += due.length
    }
  }
  if (reminders) sent += await deliverWaiting(store, websiteId, group.chatId, sheets ?? [], today)
  return { linked: true, sent }
}

/** The daily run. null = migration 0071 is not on this database yet. */
export async function runSupplierSheets(websiteId: string) {
  const store = new PriceSheetStore(getAdminSupabaseClient())
  const today = todayInVietnam()
  const sheets = await store.list({ websiteId })
  if (!sheets) return null
  const outcomes: SheetOutcome[] = []
  for (const sheet of sheets.filter((s) => s.enabled)) outcomes.push(await readOne(store, sheet, today))
  const delivered = await deliver(store, websiteId, today, true)

  // One bad reading is often the supplier typing at that moment: speak up from the second day in a row.
  const group = delivered.linked ? await linkedGroup(websiteId) : null
  if (group) {
    const names = await store.supplierNames(websiteId)
    for (const o of outcomes) {
      const sheet = sheets.find((s) => s.id === o.id)!
      if (o.ok || !sheet.error || (sheet.alertedAt && Date.now() - Date.parse(sheet.alertedAt) < REPEAT_ALERT_MS)) continue
      if (await send(group.chatId, [readErrorMessage(names[sheet.supplierId] ?? '', o.error!, profileUrl(sheet.supplierId))])) await store.saveError(sheet, o.error!, new Date().toISOString())
    }
  }
  return { read: outcomes.filter((o) => o.ok).length, failed: outcomes.filter((o) => !o.ok).length, changed: outcomes.filter((o) => o.changes).length, ...delivered }
}

/** "Đọc ngay" and right after saving a link. Callers have checked the person's permission. */
export async function readSheetNow(websiteId: string, id: string): Promise<SheetOutcome & { linked: boolean }> {
  const store = new PriceSheetStore(getAdminSupabaseClient())
  const today = todayInVietnam()
  const sheet = (await store.list({ websiteId }))?.find((s) => s.id === id)
  if (!sheet) throw new Error('Không tìm thấy bảng này.')
  const outcome = await readOne(store, sheet, today)
  return { ...outcome, linked: (await deliver(store, websiteId, today, false)).linked }
}
