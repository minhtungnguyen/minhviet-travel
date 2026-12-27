'use server'

import { revalidatePath } from 'next/cache'
import { ZodError } from 'zod'
import { resolveActor } from '@/shared/auth/session'
import type { ActorContext } from '@/shared/auth/guards'
import { newRequestId } from '@/shared/http/request-id'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { supplierDocContext } from '@/lib/suppliers/documents/wire'
import { SupplierService } from '@/lib/suppliers/service'

export type DocActionResult = { ok: true } | { ok: false; message: string }
type Context = Awaited<ReturnType<typeof supplierDocContext>>

async function change(supplierId: string, work: (actor: ActorContext, context: Context) => Promise<void>): Promise<DocActionResult> {
  try {
    await work(await resolveActor(), await supplierDocContext())
    revalidatePath(`/admin/nha-cung-cap/${supplierId}`)
    revalidatePath('/admin/nha-cung-cap')
    return { ok: true }
  } catch (error) {
    if (error instanceof ZodError) return { ok: false, message: error.issues[0]?.message ?? 'Dữ liệu chưa hợp lệ' }
    return { ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' }
  }
}

/** "Lưu trữ" / "Dùng lại" a supplier document. Documents are never deleted (history of rates). */
export async function setDocArchivedAction(supplierId: string, docId: string, archived: boolean) {
  return change(supplierId, async (actor, { service, suppliers }) => {
    const supplier = await suppliers.findById(supplierId)
    if (!supplier) throw new Error('Không tìm thấy nhà cung cấp.')
    await service.setArchived(actor, supplier.websiteId, docId, archived, newRequestId())
  })
}

export async function saveContactAction(supplierId: string, contactId: string | null, input: unknown) {
  return change(supplierId, (actor, { suppliers }) => new SupplierService(suppliers, recordAuditLog).saveContact(actor, supplierId, contactId, input, newRequestId()))
}

/** "Ngừng dùng" / "Dùng lại" a contact. Contacts are never deleted. */
export async function setContactArchivedAction(supplierId: string, contactId: string, archived: boolean) {
  return change(supplierId, (actor, { suppliers }) => new SupplierService(suppliers, recordAuditLog).setContactArchived(actor, supplierId, contactId, archived, newRequestId()))
}

export async function saveTermsAction(supplierId: string, input: unknown) {
  return change(supplierId, (actor, { suppliers }) => new SupplierService(suppliers, recordAuditLog).saveTerms(actor, supplierId, input, newRequestId()))
}
