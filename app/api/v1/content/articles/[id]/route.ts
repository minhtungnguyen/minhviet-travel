import type { NextRequest } from 'next/server'
import { withParamsRoute } from '@/shared/http/handle-route'
import { ok } from '@/shared/http/response'
import { AppError } from '@/shared/errors/app-error'
import { resolveActor } from '@/shared/auth/session'
import { uuidSchema } from '@/shared/validation/common'
import { articleUpdateSchema } from '@/modules/content/schemas/content.schema'
import { getContentService } from '@/lib/content/get-content-service'

function parseId(id: string) {
  const result = uuidSchema.safeParse(id)
  if (!result.success) throw AppError.validation('Invalid article id')
  return result.data
}

export const GET = withParamsRoute<{ id: string }>(async (_req, { id }, requestId) => {
  const actor = await resolveActor()
  const service = await getContentService()
  return ok(await service.getArticle(actor, parseId(id)), requestId)
})

export const PATCH = withParamsRoute<{ id: string }>(async (req: NextRequest, { id }, requestId) => {
  const articleId = parseId(id)
  const parsed = articleUpdateSchema.safeParse(await req.json())
  if (!parsed.success) throw AppError.validation('Invalid article payload', { issues: parsed.error.issues })
  const actor = await resolveActor()
  const service = await getContentService()
  return ok(await service.updateArticle(actor, articleId, parsed.data, requestId), requestId)
})

export const DELETE = withParamsRoute<{ id: string }>(async (_req, { id }, requestId) => {
  const actor = await resolveActor()
  const service = await getContentService()
  await service.deleteArticle(actor, parseId(id), requestId)
  return ok({ deleted: true }, requestId)
})
