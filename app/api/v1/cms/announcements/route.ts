import { revalidateTag } from 'next/cache'
import { ANNOUNCEMENTS_CACHE_TAG } from '@/lib/announcements/get-live-announcement'
import type { NextRequest } from 'next/server'
import { z } from 'zod'
import { withRoute } from '@/shared/http/handle-route'
import { ok } from '@/shared/http/response'
import { AppError } from '@/shared/errors/app-error'
import { resolveActor } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { uuidSchema } from '@/shared/validation/common'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { announcementCreateSchema } from '@/modules/cms/schemas/cms.schema'
import { CmsService } from '@/modules/cms/application/cms.service'
import { SupabaseCmsRepository } from '@/modules/cms/infrastructure/cms.repository'

const listQuerySchema = z.object({ websiteId: uuidSchema })

async function getService() {
  const client = await getServerSupabaseClient()
  return new CmsService(new SupabaseCmsRepository(client), client, recordAuditLog)
}

export const GET = withRoute(async (req: NextRequest, requestId) => {
  const parsed = listQuerySchema.safeParse(Object.fromEntries(req.nextUrl.searchParams))
  if (!parsed.success) throw AppError.validation('Invalid query parameters', { issues: parsed.error.issues })
  await resolveActor()
  const service = await getService()
  const announcements = await service.listAnnouncements(parsed.data.websiteId)
  return ok(announcements, requestId)
})

export const POST = withRoute(async (req: NextRequest, requestId) => {
  const body = await req.json()
  const parsed = announcementCreateSchema.safeParse(body)
  if (!parsed.success) throw AppError.validation('Invalid announcement payload', { issues: parsed.error.issues })
  const actor = await resolveActor()
  const service = await getService()
  const announcement = await service.createAnnouncement(actor, parsed.data, requestId)
  revalidateTag(ANNOUNCEMENTS_CACHE_TAG, { expire: 0 })
  return ok(announcement, requestId)
})
