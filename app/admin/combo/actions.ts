'use server'

import { revalidatePath, updateTag } from 'next/cache'
import { ZodError } from 'zod'
import { resolveActor } from '@/shared/auth/session'
import { newRequestId } from '@/shared/http/request-id'
import { SCHEDULED_COMBOS_TAG } from '@/lib/scheduled-combos/public'
import { syncComboSheets } from '@/lib/scheduled-combos/sheet-sync-run'
import { loadComboAdmin } from '@/app/admin/combo/load'

export type ComboActionResult = { ok: true; id?: string; count?: number } | { ok: false; message: string }

/** Public pages are ISR: refresh them right away. */
function refresh() {
  updateTag(SCHEDULED_COMBOS_TAG)
  revalidatePath('/combo', 'layout')
  revalidatePath('/sitemap.xml')
  revalidatePath('/admin/combo', 'layout')
}

async function run(work: () => Promise<{ id?: string; count?: number } | void>): Promise<ComboActionResult> {
  try {
    const result = await work()
    refresh()
    return { ok: true, ...result }
  } catch (error) {
    if (error instanceof ZodError) return { ok: false, message: error.issues[0]?.message ?? 'Dữ liệu chưa hợp lệ' }
    return { ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' }
  }
}

export async function saveComboAction(id: string | null, input: unknown) {
  return run(async () => {
    const { service, websiteId } = await loadComboAdmin()
    return { id: await service.save(await resolveActor(), websiteId ?? '', id, input, newRequestId()) }
  })
}
export async function deleteComboAction(id: string) {
  return run(async () => (await loadComboAdmin()).service.remove(await resolveActor(), id, newRequestId()))
}
export async function saveComboDepartureAction(comboId: string, departureId: string | null, row: unknown, isOpen: boolean) {
  return run(async () => (await loadComboAdmin()).service.saveDeparture(await resolveActor(), comboId, departureId, row, isOpen, newRequestId()))
}
export async function approveComboImportAction(comboId: string, importId: string, keys: string[]) {
  return run(async () => ({ count: await (await loadComboAdmin()).service.approve(await resolveActor(), comboId, importId, keys, newRequestId()) }))
}
export async function discardComboImportAction(comboId: string, importId: string) {
  return run(async () => (await loadComboAdmin()).service.discard(await resolveActor(), comboId, importId, newRequestId()))
}
async function readSheet(comboId: string, prefix = '') {
  const combo = await (await loadComboAdmin()).service.canReadSheetNow(await resolveActor(), comboId)
  const [outcome] = (await syncComboSheets(combo.websiteId, comboId)) ?? []
  if (!outcome) throw new Error('Combo này chưa bật tự đọc Google Sheet.')
  if (!outcome.ok) throw new Error(prefix + outcome.error)
}
export async function saveComboSheetAction(comboId: string, settings: { link: string; sheetSync: boolean; priceSync: string }) {
  return run(async () => {
    await (await loadComboAdmin()).service.saveSheetSettings(await resolveActor(), comboId, settings, newRequestId())
    // Read at once: a combo just switched on would otherwise show no dates until the next scheduled run.
    if (settings.sheetSync) await readSheet(comboId, 'Đã lưu, nhưng chưa đọc được bảng: ')
  })
}
export async function readComboSheetNowAction(comboId: string) {
  return run(() => readSheet(comboId))
}
