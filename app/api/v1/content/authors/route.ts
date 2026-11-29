import type { NextRequest } from 'next/server'
import { withRoute } from '@/shared/http/handle-route'
import { ok } from '@/shared/http/response'
import { AppError } from '@/shared/errors/app-error'
import { resolveActor } from '@/shared/auth/session'
import { authorCreateSchema } from '@/modules/content/schemas/content.schema'
import { getContentService } from '@/lib/content/get-content-service'

export const GET = withRoute(async (_req: NextRequest, requestId) => {
  const actor = await resolveActor()
  const service = await getContentService()
  return ok(await service.listAuthors(actor), requestId)
})

export const POST = withRoute(async (req: NextRequest, requestId) => {
  const parsed = authorCreateSchema.safeParse(await req.json())
  if (!parsed.success) throw AppError.validation('Invalid author payload', { issues: parsed.error.issues })
  const actor = await resolveActor()
  const service = await getContentService()
  return ok(await service.createAuthor(actor, parsed.data, requestId), requestId)
})
