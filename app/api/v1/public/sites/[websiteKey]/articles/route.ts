import type { NextRequest } from 'next/server'
import { z } from 'zod'
import { withParamsRoute } from '@/shared/http/handle-route'
import { ok } from '@/shared/http/response'
import { AppError } from '@/shared/errors/app-error'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { localeSchema, uuidSchema } from '@/shared/validation/common'
import { resolveWebsiteByKey } from '@/shared/organization/resolve-website-by-key'
import { foldVietnamese } from '@/modules/content/domain/article-content'
import { SupabaseContentRepository } from '@/modules/content/infrastructure/content.repository'

const querySchema = z.object({
  locale: localeSchema.default('vi'),
  categoryId: uuidSchema.optional(),
  q: z.string().max(200).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
})

/**
 * Anonymous. RLS (public_read_published_content_articles) is the gate; the
 * repository repeats status = PUBLISHED and published_at <= now() as
 * defense in depth. Bodies are not included in listings.
 */
export const GET = withParamsRoute<{ websiteKey: string }>(async (req: NextRequest, { websiteKey }, requestId) => {
  const parsed = querySchema.safeParse(Object.fromEntries(req.nextUrl.searchParams))
  if (!parsed.success) throw AppError.validation('Invalid query parameters', { issues: parsed.error.issues })
  const client = await getServerSupabaseClient()
  const website = await resolveWebsiteByKey(client, websiteKey)
  if (website.status !== 'ACTIVE') throw AppError.notFound('Website', websiteKey)
  const repository = new SupabaseContentRepository(client)
  const result = await repository.listPublishedArticles({
    websiteId: website.id,
    locale: parsed.data.locale,
    categoryId: parsed.data.categoryId,
    search: parsed.data.q ? foldVietnamese(parsed.data.q) : undefined,
    page: parsed.data.page,
    pageSize: parsed.data.pageSize,
  })
  return ok(result, requestId)
})
