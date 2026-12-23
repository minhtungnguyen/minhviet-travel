import type { NextRequest } from 'next/server'
import { withRoute } from '@/shared/http/handle-route'
import { ok } from '@/shared/http/response'
import { readUploadForm } from '@/shared/http/form-data'
import { AppError } from '@/shared/errors/app-error'
import { resolveActor } from '@/shared/auth/session'
import { loadComboAdmin } from '@/app/admin/combo/load'
import { COMBO_FILE_MAX_BYTES } from '@/lib/scheduled-combos/service'

export const runtime = 'nodejs'

/**
 * POST multipart/form-data: comboId, file (.xlsx). Stores the comparison and
 * returns its id. A route, not a server action: supplier files are over the
 * 1 MB limit of actions.
 */
export const POST = withRoute(async (req: NextRequest, requestId) => {
  const actor = await resolveActor()
  const form = await readUploadForm(req)
  const file = form.get('file')
  if (!(file instanceof File) || file.size === 0) throw AppError.validation('Chọn file Excel (.xlsx) của nhà cung cấp.')
  if (!/\.xlsx$/i.test(file.name)) throw AppError.validation('Chỉ nhận file .xlsx. File .xls cũ: mở bằng Excel rồi lưu lại thành .xlsx.')
  if (file.size > COMBO_FILE_MAX_BYTES) throw AppError.validation('File lớn hơn 10 MB.')
  const { service } = await loadComboAdmin()
  const id = await service.uploadFile(actor, String(form.get('comboId') ?? ''), { name: file.name, data: Buffer.from(await file.arrayBuffer()) }, requestId)
  return ok({ id }, requestId)
})
