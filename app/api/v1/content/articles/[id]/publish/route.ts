import type { NextRequest } from 'next/server'
import { withParamsRoute } from '@/shared/http/handle-route'
import { ok } from '@/shared/http/response'
import { AppError } from '@/shared/errors/app-error'
import { resolveActor } from '@/shared/auth/session'
import { uuidSchema } from '@/shared/validation/common'
import { articlePublishSchema } from '@/modules/content/schemas/content.schema'
import { getContentService } from '@/lib/content/get-content-service'

/** Body: `{}` to publish now, `{ "scheduledPublishAt": "<ISO>" }` to schedule. */
export const POST = withParamsRoute<{ id: string }>(async (req: NextRequest, { id }, requestId) => {
  const idResult = uuidSchema.safeParse(id)
  if (!idResult.success) throw AppError.validation('Invalid article id')
  const raw = await req.text()
  const parsed = articlePublishSchema.safeParse(raw ? JSON.parse(raw) : {})
  if (!parsed.success) throw AppError.validation('Invalid publish payload', { issues: parsed.error.issues })
  const actor = await resolveActor()
  const service = await getContentService()
  return ok(await service.publish(actor, idResult.data, parsed.data, requestId), requestId)
})
