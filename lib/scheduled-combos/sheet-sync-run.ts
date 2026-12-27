import 'server-only'
import { readWorkbook, type SheetData } from '@/lib/ai-import/xlsx'
import { downloadSheetFile } from '@/lib/google-sheets/download'
import { todayInVietnam } from '@/lib/group-tours/derive'
import { escapeTelegramHtml, getOpsTelegramConfig, sendTelegramMessage } from '@/lib/telegram'
import { ComboAdminRepository } from '@/lib/scheduled-combos/admin-repository'
import { parseSchedule } from '@/lib/scheduled-combos/sheet-parser'
import { newlyWaiting, notYetDeclined, planSheetSync, sameWaiting, type SyncCounts } from '@/lib/scheduled-combos/sheet-sync'
import { SheetSyncStore, type SheetState } from '@/lib/scheduled-combos/sheet-sync-store'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'

/** The same trouble is reported once a day, not every half hour. */
const REPEAT_ALERT_MS = 24 * 3600_000

export type SyncOutcome = { comboId: string; name: string; ok: boolean; error?: string; counts?: SyncCounts; importId?: string }

const downloadSheet = async (sheetId: string): Promise<SheetData[]> => readWorkbook(await downloadSheetFile(sheetId))

async function notify(lines: string[]) {
  const config = getOpsTelegramConfig()
  if (!config) return
  await sendTelegramMessage(config, lines.join('\n')).catch((e) => console.error('[combo-sheet] telegram failed', e instanceof Error ? e.message : e))
}

const adminUrl = (path: string) => `${process.env.APP_URL?.trim().replace(/\/$/, '') || 'https://minhviettravel.com'}/admin/combo/${path}`

async function syncOne(repo: ComboAdminRepository, store: SheetSyncStore, state: SheetState, sheet: () => Promise<SheetData[]>): Promise<SyncOutcome> {
  const checkedAt = new Date().toISOString()
  const today = todayInVietnam()
  let name = state.id
  try {
    const sheets = await sheet()
    const combo = await repo.find(state.id, today)
    if (!combo) throw new Error('Không đọc được combo.')
    name = combo.name
    const parsed = parseSchedule(sheets, { priceClasses: combo.priceClasses, ageBands: combo.ageBands, sourceMatch: combo.sourceMatch, needsFlight: combo.components.includes('FLIGHT'), today })
    const plan = planSheetSync(parsed, combo.departures, today, state.priceSync)
    if (!plan.ok) throw new Error(plan.error)

    const earlier = await store.sheetImports(state.id)
    const waiting = notYetDeclined(plan.waiting, earlier.declined)
    const counts = { ...plan.counts, waiting: waiting.length }
    await store.apply(state.id, plan.apply, checkedAt, counts)
    if (plan.published.length) await store.addPublished(state.id, plan.published, { ...plan.summary, skipped: [] })

    const [latest] = earlier.pending
    const keep = latest !== undefined && !latest.stale && !plan.published.length && earlier.pending.length === 1 && sameWaiting(latest.changes, waiting)
    let importId = keep ? latest.id : undefined
    if (!keep) {
      await store.dropPending(earlier.pending.map((p) => p.id))
      if (waiting.length) importId = await store.addWaiting(state.id, waiting, plan.summary)
    }

    const fresh = newlyWaiting(waiting, earlier.pending.flatMap((p) => p.changes)).length
    if (counts.newDates || counts.newPrices || fresh) {
      await notify([
        `📅 <b>${escapeTelegramHtml(name)}</b>`,
        ...(counts.newDates ? [`${counts.newDates} ngày mới đã tự lên lịch.`] : []),
        ...(counts.newPrices ? [`${counts.newPrices} ngày đã tự cập nhật giá.`] : []),
        ...(fresh && importId ? [`${fresh} thay đổi mới cần người duyệt: ${adminUrl(`${state.id}/nhap/${importId}`)}`] : []),
      ])
    }
    return { comboId: state.id, name, ok: true, counts, importId }
  } catch (e) {
    const error = e instanceof Error ? e.message : 'Lỗi không rõ'
    // One bad reading is often the supplier typing at that moment: speak up from the second in a row.
    const alert = state.error !== undefined && (!state.alertedAt || Date.now() - Date.parse(state.alertedAt) > REPEAT_ALERT_MS)
    await store.fail(state.id, error, alert ? checkedAt : undefined).catch((x) => console.error('[combo-sheet] could not record the failure', x instanceof Error ? x.message : x))
    if (alert) {
      await notify([
        `⚠️ <b>${escapeTelegramHtml(name)}</b>: tạm dừng cập nhật từ Google Sheet`,
        escapeTelegramHtml(error),
        `Web giữ nguyên giá và lịch cũ. Quá thời hạn số chỗ, web tự ghi "Liên hệ xác nhận chỗ". Xem tại: ${adminUrl(state.id)}`,
      ])
    }
    console.error('[combo-sheet]', state.id, error)
    return { comboId: state.id, name, ok: false, error }
  }
}

/**
 * Reads every sheet that is switched on (or one combo, for the "Đọc ngay"
 * button). Callers have checked the cron secret or the person's permission.
 * null = migration 0058 is not on this database yet.
 */
export async function syncComboSheets(websiteId: string, onlyComboId?: string): Promise<SyncOutcome[] | null> {
  const client = getAdminSupabaseClient()
  const store = new SheetSyncStore(client)
  const repo = new ComboAdminRepository(client)
  const active = await store.active(websiteId)
  if (!active) return null
  // Several departure cities share one file: download it once.
  const files = new Map<string, Promise<SheetData[]>>()
  const out: SyncOutcome[] = []
  for (const state of active.filter((s) => !onlyComboId || s.id === onlyComboId)) {
    const id = state.sheetId!
    out.push(await syncOne(repo, store, state, () => files.get(id) ?? files.set(id, downloadSheet(id)).get(id)!))
  }
  return out
}
