import { withParamsRoute } from '@/shared/http/handle-route'
import { ok } from '@/shared/http/response'
import { AppError } from '@/shared/errors/app-error'
import { resolveActor } from '@/shared/auth/session'
import { uuidSchema } from '@/shared/validation/common'
import { getContentService } from '@/lib/content/get-content-service'

export const POST = withParamsRoute<{ id: string }>(async (_req, { id }, requestId) => {
  const idResult = uuidSchema.safeParse(id)
  if (!idResult.success) throw AppError.validation('Invalid article id')
  const actor = await resolveActor()
  const service = await getContentService()
  return ok(await service.submitForReview(actor, idResult.data, requestId), requestId)
})
