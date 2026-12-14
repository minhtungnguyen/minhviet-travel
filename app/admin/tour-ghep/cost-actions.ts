'use server'

import { revalidatePath } from 'next/cache'
import { ZodError } from 'zod'
import { resolveActor } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { GroupTourCostRepository } from '@/lib/group-tour-costs/repository'
import { GroupTourCostService } from '@/lib/group-tour-costs/service'
import { newRequestId } from '@/shared/http/request-id'

export async function saveGroupTourCostAction(websiteId: string, tourId: string, input: unknown): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    const actor = await resolveActor()
    const client = await getServerSupabaseClient()
    await new GroupTourCostService(new GroupTourCostRepository(client), recordAuditLog).save(actor, websiteId, tourId, input, newRequestId())
    revalidatePath(`/admin/tour-ghep/${tourId}`)
    return { ok: true }
  } catch (error) {
    if (error instanceof ZodError) return { ok: false, message: error.issues[0]?.message ?? 'Dữ liệu chưa hợp lệ' }
    return { ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' }
  }
}
