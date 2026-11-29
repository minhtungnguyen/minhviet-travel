import type { NextRequest } from 'next/server'
import { withRoute } from '@/shared/http/handle-route'
import { ok } from '@/shared/http/response'
import { AppError } from '@/shared/errors/app-error'
import { resolveActor } from '@/shared/auth/session'
import { articleCreateSchema, articleListQuerySchema } from '@/modules/content/schemas/content.schema'
import { getContentService } from '@/lib/content/get-content-service'

export const GET = withRoute(async (req: NextRequest, requestId) => {
  const parsed = articleListQuerySchema.safeParse(Object.fromEntries(req.nextUrl.searchParams))
  if (!parsed.success) throw AppError.validation('Invalid query parameters', { issues: parsed.error.issues })
  const actor = await resolveActor()
  const service = await getContentService()
  return ok(await service.listArticles(actor, parsed.data), requestId)
})

export const POST = withRoute(async (req: NextRequest, requestId) => {
  const parsed = articleCreateSchema.safeParse(await req.json())
  if (!parsed.success) throw AppError.validation('Invalid article payload', { issues: parsed.error.issues })
  const actor = await resolveActor()
  const service = await getContentService()
  return ok(await service.createArticle(actor, parsed.data, requestId), requestId)
})
