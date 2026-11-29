import type { NextRequest } from 'next/server'
import { z } from 'zod'
import { withRoute } from '@/shared/http/handle-route'
import { ok } from '@/shared/http/response'
import { AppError } from '@/shared/errors/app-error'
import { resolveActor } from '@/shared/auth/session'
import { localeSchema, uuidSchema } from '@/shared/validation/common'
import { categoryCreateSchema } from '@/modules/content/schemas/content.schema'
import { getContentService } from '@/lib/content/get-content-service'

const listQuerySchema = z.object({ websiteId: uuidSchema, locale: localeSchema.default('vi') })

export const GET = withRoute(async (req: NextRequest, requestId) => {
  const parsed = listQuerySchema.safeParse(Object.fromEntries(req.nextUrl.searchParams))
  if (!parsed.success) throw AppError.validation('Invalid query parameters', { issues: parsed.error.issues })
  const actor = await resolveActor()
  const service = await getContentService()
  return ok(await service.listCategories(actor, parsed.data.websiteId, parsed.data.locale), requestId)
})

export const POST = withRoute(async (req: NextRequest, requestId) => {
  const parsed = categoryCreateSchema.safeParse(await req.json())
  if (!parsed.success) throw AppError.validation('Invalid category payload', { issues: parsed.error.issues })
  const actor = await resolveActor()
  const service = await getContentService()
  return ok(await service.createCategory(actor, parsed.data, requestId), requestId)
})
