'use server'

import { revalidatePath } from 'next/cache'
import { resolveActor } from '@/shared/auth/session'
import { newRequestId } from '@/shared/http/request-id'
import { supplierDocContext } from '@/lib/suppliers/documents/wire'

export type DocActionResult = { ok: true } | { ok: false; message: string }

/** "Lưu trữ" / "Dùng lại" a supplier document. Documents are never deleted (history of rates). */
export async function setDocArchivedAction(supplierId: string, docId: string, archived: boolean): Promise<DocActionResult> {
  try {
    const actor = await resolveActor()
    const { service, suppliers } = await supplierDocContext()
    const supplier = await suppliers.findById(supplierId)
    if (!supplier) return { ok: false, message: 'Không tìm thấy nhà cung cấp.' }
    await service.setArchived(actor, supplier.websiteId, docId, archived, newRequestId())
    revalidatePath(`/admin/nha-cung-cap/${supplierId}`)
    return { ok: true }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' }
  }
}
