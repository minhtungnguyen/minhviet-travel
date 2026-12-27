import type { NextRequest } from 'next/server'
import { ZodError } from 'zod'
import { withParamsRoute } from '@/shared/http/handle-route'
import { ok } from '@/shared/http/response'
import { readUploadForm } from '@/shared/http/form-data'
import { AppError } from '@/shared/errors/app-error'
import { resolveActor } from '@/shared/auth/session'
import { supplierDocContext } from '@/lib/suppliers/documents/wire'

export const runtime = 'nodejs'

/**
 * POST multipart/form-data: `payload` (JSON of supplierDocInputSchema),
 * optional `docId` (edit), optional `file` (≤25 MB → bucket supplier-private).
 * Rules: lib/suppliers/documents/service.ts + RLS policies/0036.
 */
export const POST = withParamsRoute<{ id: string }>(async (req: NextRequest, params, requestId) => {
  const actor = await resolveActor()
  const { service, suppliers } = await supplierDocContext()
  const supplier = await suppliers.findById(params.id)
  if (!supplier) throw AppError.notFound('Supplier', params.id)

  const form = await readUploadForm(req)
  let payload: unknown
  try {
    payload = JSON.parse(String(form.get('payload') ?? '{}'))
  } catch {
    throw AppError.validation('Dữ liệu gửi lên chưa đúng.')
  }
  const docId = String(form.get('docId') ?? '') || null
  const raw = form.get('file')
  const file = raw && typeof raw === 'object' && 'arrayBuffer' in raw && (raw as File).size > 0 ? (raw as File) : null
  const upload = file ? { name: file.name, mime: file.type, data: Buffer.from(await file.arrayBuffer()) } : null

  try {
    const id = await service.save(actor, supplier.websiteId, supplier.id, docId, payload, upload, requestId)
    return ok({ id }, requestId)
  } catch (error) {
    if (error instanceof ZodError) throw AppError.validation(error.issues[0]?.message ?? 'Dữ liệu chưa hợp lệ')
    throw error
  }
})
