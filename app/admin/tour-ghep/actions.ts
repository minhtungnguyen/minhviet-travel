'use server'

import { revalidatePath } from 'next/cache'
import { expirePublicData } from '@/shared/cache/public-data'
import { ZodError } from 'zod'
import { resolveActor } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { GroupTourService, type ImportSummary } from '@/modules/group-tours/application/group-tour.service'
import { GroupTourRepository } from '@/modules/group-tours/infrastructure/group-tour.repository'
import { parseDepartureCsv, parseImportJson } from '@/lib/group-tours/import-format'
import { newRequestId } from '@/shared/http/request-id'

export type GroupTourActionResult = { ok: true; id?: string } | { ok: false; message: string }
export type GroupTourImportResult = { ok: true; summary: ImportSummary } | { ok: false; message: string }

async function getService() {
  const client = await getServerSupabaseClient()
  return new GroupTourService(new GroupTourRepository(client), client, recordAuditLog)
}

/** Public pages are ISR: refresh them right away instead of waiting for `revalidate`. */
function revalidatePublic() {
  expirePublicData('group-tours')
  revalidatePath('/', 'page')
  revalidatePath('/tour-ghep-quoc-te', 'layout')
  revalidatePath('/tour-ghep-trong-nuoc', 'layout')
  revalidatePath('/sitemap.xml')
  revalidatePath('/admin/tour-ghep')
}

function toMessage(error: unknown) {
  if (error instanceof ZodError) {
    const first = error.issues[0]
    return `Dữ liệu chưa hợp lệ ở "${first?.path.join('.')}": ${first?.message}`
  }
  return error instanceof Error ? error.message : 'Có lỗi xảy ra.'
}

export async function saveGroupTourAction(id: string | null, input: unknown): Promise<GroupTourActionResult> {
  try {
    const actor = await resolveActor()
    const savedId = await (await getService()).save(actor, id, input, newRequestId())
    revalidatePublic()
    return { ok: true, id: savedId }
  } catch (error) {
    return { ok: false, message: toMessage(error) }
  }
}

export async function deleteGroupTourAction(id: string): Promise<GroupTourActionResult> {
  try {
    const actor = await resolveActor()
    await (await getService()).remove(actor, id, newRequestId())
    revalidatePublic()
    return { ok: true }
  } catch (error) {
    return { ok: false, message: toMessage(error) }
  }
}

/** JSON file (format minhviet.group-tours.v1) or CSV of dates. */
export async function importGroupToursAction(websiteId: string, kind: 'json' | 'csv', text: string): Promise<GroupTourImportResult> {
  try {
    const actor = await resolveActor()
    const service = await getService()
    let summary: ImportSummary
    if (kind === 'json') {
      const parsed = parseImportJson(text)
      if (!parsed.ok) return { ok: false, message: parsed.issues.map((i) => `${i.where}: ${i.message}`).join('; ') }
      summary = await service.importTours(actor, websiteId, parsed.file, newRequestId())
    } else {
      const parsed = parseDepartureCsv(text)
      if (!parsed.ok) return { ok: false, message: parsed.issues.map((i) => `${i.where}: ${i.message}`).join('; ') }
      summary = await service.importDepartures(actor, websiteId, parsed.rows, newRequestId())
    }
    revalidatePublic()
    return { ok: true, summary }
  } catch (error) {
    return { ok: false, message: toMessage(error) }
  }
}

export async function suggestInternalCodeAction(
  websiteId: string,
  supplierCode: string,
  countryCode: string,
): Promise<{ ok: true; code: string } | { ok: false; message: string }> {
  try {
    const actor = await resolveActor()
    const code = await (await getService()).suggestInternalCode(actor, websiteId, supplierCode, countryCode)
    return { ok: true, code }
  } catch (error) {
    return { ok: false, message: toMessage(error) }
  }
}

/** Bước D1: nhóm cùng hành trình (Đồng ý / Bỏ qua gợi ý, thêm, tách, nhãn khuyên chọn). */
export type CompareGroupOp =
  | { op: 'join'; id: string; otherId: string }
  | { op: 'skip'; id: string; otherId: string }
  | { op: 'leave'; id: string }
  | { op: 'recommend'; id: string; reason: string | null }

export async function compareGroupAction(input: CompareGroupOp): Promise<GroupTourActionResult> {
  try {
    const actor = await resolveActor()
    const service = await getService()
    const requestId = newRequestId()
    if (input.op === 'join') await service.joinGroup(actor, input.id, input.otherId, requestId)
    else if (input.op === 'skip') await service.skipSuggestion(actor, input.id, input.otherId, requestId)
    else if (input.op === 'leave') await service.leaveGroup(actor, input.id, requestId)
    else await service.setRecommended(actor, input.id, input.reason, requestId)
    revalidatePublic()
    revalidatePath('/admin/tour-ghep/goi-y-gom-nhom')
    revalidatePath(`/admin/tour-ghep/${input.id}`)
    return { ok: true }
  } catch (error) {
    return { ok: false, message: toMessage(error) }
  }
}
