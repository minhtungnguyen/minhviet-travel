'use server'

import { revalidatePath } from 'next/cache'
import { expirePublicData } from '@/shared/cache/public-data'
import { resolveActor } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { ShowroomService } from '@/modules/showroom/application/showroom.service'
import { ShowroomRepository } from '@/modules/showroom/infrastructure/showroom.repository'
import { newRequestId } from '@/shared/http/request-id'
import { ZodError } from 'zod'

export type ShowroomActionResult = { ok: true; id?: string } | { ok: false; message: string }

async function getService() {
  const client = await getServerSupabaseClient()
  return new ShowroomService(new ShowroomRepository(client), client, recordAuditLog)
}

/** Public pages are ISR: refresh them right away instead of waiting for `revalidate`. */
function revalidatePublic() {
  expirePublicData('showroom')
  revalidatePath('/cruises', 'layout')
  revalidatePath('/hotels', 'layout')
  revalidatePath('/sitemap.xml')
  revalidatePath('/admin/showroom')
}

function toMessage(error: unknown) {
  if (error instanceof ZodError) {
    const first = error.issues[0]
    return `Dữ liệu chưa hợp lệ ở "${first?.path.join('.')}": ${first?.message}`
  }
  return error instanceof Error ? error.message : 'Có lỗi xảy ra.'
}

export async function saveShowroomItemAction(id: string | null, input: unknown): Promise<ShowroomActionResult> {
  try {
    const actor = await resolveActor()
    const savedId = await (await getService()).save(actor, id, input, newRequestId())
    revalidatePublic()
    return { ok: true, id: savedId }
  } catch (error) {
    return { ok: false, message: toMessage(error) }
  }
}

export async function deleteShowroomItemAction(id: string): Promise<ShowroomActionResult> {
  try {
    const actor = await resolveActor()
    await (await getService()).remove(actor, id, newRequestId())
    revalidatePublic()
    return { ok: true }
  } catch (error) {
    return { ok: false, message: toMessage(error) }
  }
}

export async function createShowroomAreaAction(input: unknown): Promise<ShowroomActionResult> {
  try {
    const actor = await resolveActor()
    const areaId = await (await getService()).createArea(actor, input, newRequestId())
    revalidatePublic()
    return { ok: true, id: areaId }
  } catch (error) {
    return { ok: false, message: toMessage(error) }
  }
}

export async function updateShowroomAreaAction(id: string, input: unknown): Promise<ShowroomActionResult> {
  try {
    const actor = await resolveActor()
    await (await getService()).updateArea(actor, id, input, newRequestId())
    revalidatePublic()
    return { ok: true, id }
  } catch (error) {
    return { ok: false, message: toMessage(error) }
  }
}
