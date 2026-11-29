import type { NextRequest } from 'next/server'
import { z } from 'zod'
import { withParamsRoute } from '@/shared/http/handle-route'
import { ok } from '@/shared/http/response'
import { AppError } from '@/shared/errors/app-error'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { localeSchema, slugSchema } from '@/shared/validation/common'
import { resolveWebsiteByKey } from '@/shared/organization/resolve-website-by-key'
import { SupabaseContentRepository } from '@/modules/content/infrastructure/content.repository'

const querySchema = z.object({ locale: localeSchema.default('vi') })

/** Anonymous. Returns `{ article }`, or `{ redirectTo }` when the slug was renamed. */
export const GET = withParamsRoute<{ websiteKey: string; slug: string }>(async (req: NextRequest, { websiteKey, slug }, requestId) => {
  const parsed = querySchema.safeParse(Object.fromEntries(req.nextUrl.searchParams))
  if (!parsed.success) throw AppError.validation('Invalid query parameters', { issues: parsed.error.issues })
  const slugResult = slugSchema.safeParse(slug.toLowerCase())
  if (!slugResult.success) throw AppError.notFound('ContentArticle', slug)
  const client = await getServerSupabaseClient()
  const website = await resolveWebsiteByKey(client, websiteKey)
  if (website.status !== 'ACTIVE') throw AppError.notFound('Website', websiteKey)
  const repository = new SupabaseContentRepository(client)
  const article = await repository.findPublishedArticleBySlug(website.id, parsed.data.locale, slugResult.data)
  if (article) return ok({ article }, requestId)
  const redirectTo = await repository.findSlugRedirect(website.id, parsed.data.locale, slugResult.data)
  if (redirectTo) return ok({ redirectTo }, requestId)
  throw AppError.notFound('ContentArticle', slug)
})
