'use server'

import { revalidatePath } from 'next/cache'
import { expirePublicData } from '@/shared/cache/public-data'
import { ZodError } from 'zod'
import { resolveActor, type ActorContext } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { GroupTourRepository } from '@/modules/group-tours/infrastructure/group-tour.repository'
import { PickupRepository } from '@/lib/group-tour-pickups/repository'
import { PickupService } from '@/lib/group-tour-pickups/service'
import type { TourPickup } from '@/lib/group-tour-pickups/schema'
import { newRequestId } from '@/shared/http/request-id'

type Failed = { ok: false; message: string }
export type PickupActionResult = { ok: true; id?: string } | Failed

function toMessage(error: unknown) {
  if (error instanceof ZodError) {
    const issue = error.issues[0]
    const row = typeof issue?.path[0] === 'number' ? `Điểm đón ${issue.path[0] + 1}: ` : ''
    return `${row}${issue?.message ?? 'Dữ liệu chưa hợp lệ'}`
  }
  return error instanceof Error ? error.message : 'Có lỗi xảy ra.'
}

async function run<T extends object>(work: (service: PickupService, actor: ActorContext) => Promise<T>): Promise<({ ok: true } & T) | Failed> {
  try {
    const actor = await resolveActor()
    const client = await getServerSupabaseClient()
    const service = new PickupService(new PickupRepository(client), new GroupTourRepository(client), client, recordAuditLog)
    return { ok: true, ...(await work(service, actor)) }
  } catch (error) {
    return { ok: false, message: toMessage(error) }
  }
}

/** Points, areas and places show on the tour pages, the cards and the filters. */
function refresh() {
  expirePublicData('group-tours')
  revalidatePath('/admin/tour-ghep', 'layout')
  revalidatePath('/', 'page')
  revalidatePath('/tour-ghep-quoc-te', 'layout')
  revalidatePath('/tour-ghep-trong-nuoc', 'layout')
}

export async function savePickupsAction(tourId: string, input: unknown): Promise<PickupActionResult> {
  return run(async (service, actor) => {
    await service.saveForTour(actor, tourId, input, newRequestId())
    refresh()
    return {}
  })
}

/** "Chép từ tour khác": the points of another tour, to fill the form. Nothing is saved. */
export async function loadPickupsAction(tourId: string): Promise<{ ok: true; pickups: TourPickup[] } | Failed> {
  return run(async (service, actor) => ({ pickups: await service.listForTour(actor, tourId) }))
}

export async function savePickupAreaAction(websiteId: string, id: string | null, input: unknown): Promise<PickupActionResult> {
  return run(async (service, actor) => {
    const savedId = await service.saveArea(actor, websiteId, id, input, newRequestId())
    refresh()
    return { id: savedId }
  })
}

export async function savePickupPlaceAction(websiteId: string, id: string | null, input: unknown): Promise<PickupActionResult> {
  return run(async (service, actor) => {
    const savedId = await service.savePlace(actor, websiteId, id, input, newRequestId())
    refresh()
    return { id: savedId }
  })
}

export async function savePickupCostAction(tourId: string, input: unknown): Promise<PickupActionResult> {
  return run(async (service, actor) => {
    await service.saveCost(actor, tourId, input, newRequestId())
    revalidatePath(`/admin/tour-ghep/${tourId}`)
    return {}
  })
}
