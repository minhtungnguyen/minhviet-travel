'use server'

import { revalidatePath } from 'next/cache'
import { ZodError } from 'zod'
import { resolveActor } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { SupplierRepository } from '@/lib/suppliers/repository'
import { SupplierService } from '@/lib/suppliers/service'
import { newRequestId } from '@/shared/http/request-id'

export type SupplierActionResult = { ok: true; id: string } | { ok: false; message: string }

export async function saveSupplierAction(websiteId: string, id: string | null, input: unknown): Promise<SupplierActionResult> {
  try {
    const actor = await resolveActor()
    const client = await getServerSupabaseClient()
    const savedId = await new SupplierService(new SupplierRepository(client), recordAuditLog).save(actor, websiteId, id, input, newRequestId())
    revalidatePath('/admin/nha-cung-cap')
    return { ok: true, id: savedId }
  } catch (error) {
    if (error instanceof ZodError) return { ok: false, message: error.issues[0]?.message ?? 'Dữ liệu chưa hợp lệ' }
    return { ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' }
  }
}

/** Add, rename, reorder or hide a supplier group (Admin → Nhà cung cấp → Nhóm). */
export async function saveSupplierGroupAction(websiteId: string, id: string | null, input: unknown): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    const actor = await resolveActor()
    const client = await getServerSupabaseClient()
    await new SupplierService(new SupplierRepository(client), recordAuditLog).saveCategory(actor, websiteId, id, input, newRequestId())
    revalidatePath('/admin/nha-cung-cap', 'layout')
    return { ok: true }
  } catch (error) {
    if (error instanceof ZodError) return { ok: false, message: error.issues[0]?.message ?? 'Dữ liệu chưa hợp lệ' }
    return { ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' }
  }
}
