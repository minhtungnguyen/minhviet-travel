'use server'

import { revalidatePath } from 'next/cache'
import { ZodError, z } from 'zod'
import type { SupabaseClient } from '@supabase/supabase-js'
import { resolveActor, hasPermission } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { newRequestId } from '@/shared/http/request-id'
import { getContentService } from '@/lib/content/get-content-service'
import { CONTENT_BASE_PATH } from '@/constants/content'
import { articleCreateSchema, articleUpdateSchema, categoryCreateSchema, categoryUpdateSchema } from '@/modules/content/schemas/content.schema'
import { articleZodErrorMessage } from '@/lib/content/article-body-issues'
import { SERVICE_TOPIC_BLOCK_PATHS } from '@/lib/content/service-topic-routes'
import { SELF_APPROVAL_MESSAGE, selfApprovalBlocked } from '@/lib/pipelines/evaluate'

export type NewsActionResult = { ok: true; id?: string; warning?: string } | { ok: false; message: string }

/**
 * What the editor pressed:
 * draft = just save; review = send to a manager; publish = approve and put
 * live (or keep live) now; return = send a submitted post back to draft.
 */
export type NewsIntent = 'draft' | 'review' | 'publish' | 'return'

const seoInputSchema = z.object({ title: z.string().trim().max(70), description: z.string().trim().max(170) }).strict()
/** "Chủ đề dịch vụ liên quan" + "Hiển thị đến" (migration 0047). Absent = leave as is. */
const servingInputSchema = z
  .object({ serviceTopicIds: z.array(z.string().uuid()).max(20), expiresAt: z.string().datetime({ offset: true }).nullable() })
  .strict()

const FIELD_LABELS: Record<string, string> = {
  title: 'Tiêu đề',
  slug: 'Đường dẫn',
  excerpt: 'Tóm tắt',
  body: 'Nội dung',
  name: 'Tên chuyên mục',
  description: 'Mô tả',
  primaryCategoryId: 'Chuyên mục',
  coverImagePath: 'Ảnh bìa',
  publishedAt: 'Ngày đăng',
}

/** `input` = what was validated, so a body problem can name the exact heading/paragraph. */
function toMessage(error: unknown, input?: unknown): string {
  if (error instanceof ZodError) return articleZodErrorMessage(error, input, FIELD_LABELS)
  const message = error instanceof Error ? error.message : 'Có lỗi xảy ra.'
  if (/already used|duplicate key|23505/i.test(message)) return 'Đường dẫn (slug) này đã được dùng. Hãy đổi slug khác.'
  if (/reserved/i.test(message)) return 'Đường dẫn này trùng với một trang có sẵn của website. Hãy chọn slug khác.'
  if (/content\.article\.publish/i.test(message)) return 'Tài khoản chưa có quyền đăng bài. Hãy bấm “Gửi duyệt” để quản lý đăng.'
  if (/content\.article\.review/i.test(message)) return 'Tài khoản chưa có quyền duyệt bài.'
  if (/saved by someone else/i.test(message)) return 'Có người vừa lưu bài này. Tải lại trang rồi sửa tiếp.'
  if (/migration 0047/i.test(message)) return 'Chủ đề dịch vụ và “Hiển thị đến” chưa bật trên database (cần chạy migration 0047). Bài đã lưu, nhưng chưa lưu được hai mục này.'
  if (/Service topic is hidden/i.test(message)) return 'Có chủ đề dịch vụ đang ẩn hoặc không thuộc website này. Bỏ chọn chủ đề đó rồi lưu lại.'
  if (/Changing a published or scheduled article/i.test(message)) return 'Bài đang hiển thị: chỉ người có quyền đăng bài mới đổi được chủ đề dịch vụ và “Hiển thị đến”.'
  if (/Cần ghi lý do|Lý do tối đa/i.test(message)) return message
  if (/Cannot move an article/i.test(message)) return 'Bài đang ở trạng thái không thể chuyển như vậy. Tải lại trang để xem trạng thái mới.'
  return message
}

function revalidateNews(slug?: string) {
  revalidatePath(CONTENT_BASE_PATH, 'layout')
  if (slug) revalidatePath(`${CONTENT_BASE_PATH}/${slug}`)
  revalidatePath('/')
  revalidatePath('/sitemap.xml')
  revalidatePath('/admin/tin-tuc', 'layout')
  // Service pages that show a "bài viết theo dịch vụ" block (lib/content/service-topic-routes.ts).
  for (const path of SERVICE_TOPIC_BLOCK_PATHS) revalidatePath(path)
}

async function saveSeo(websiteId: string, articleId: string, slug: string, fallbackTitle: string, input: z.infer<typeof seoInputSchema>) {
  const db = (await getServerSupabaseClient()) as unknown as SupabaseClient
  if (!input.title && !input.description) {
    const { error } = await db.from('seo_metadata').delete().eq('entity_type', 'content_article').eq('entity_id', articleId).eq('locale', 'vi')
    if (error) throw error
    return
  }
  const { error } = await db.from('seo_metadata').upsert(
    {
      website_id: websiteId,
      locale: 'vi',
      entity_type: 'content_article',
      entity_id: articleId,
      slug,
      // Empty title: store the marker the public page reads as "tự sinh" (isAutoStoredSeoTitle),
      // so the formula keeps following later edits of the article title.
      title: input.title || `${fallbackTitle} | Minh Việt Travel`,
      meta_description: input.description || null,
    },
    { onConflict: 'website_id,entity_type,entity_id,locale' },
  )
  if (error) throw error
}

/**
 * Create or update a post, save its SEO texts, then move it along the
 * workflow. Every step is permission-checked by the service and again by
 * the database guard (policies/0008), so Marketing can write and submit
 * while only a manager approves and publishes.
 */
export async function saveNewsAction(
  id: string | null,
  input: Record<string, unknown>,
  extra: { seo?: unknown; publishedAt?: string | null; serving?: unknown; reason?: string },
  intent: NewsIntent,
): Promise<NewsActionResult> {
  try {
    const actor = await resolveActor()
    const service = await getContentService()
    const requestId = newRequestId()
    let articleId = id

    if (articleId) {
      await service.updateArticle(actor, articleId, articleUpdateSchema.parse(input), requestId)
    } else {
      const created = await service.createArticle(actor, articleCreateSchema.parse(input), requestId)
      articleId = created.id
    }

    let article = await service.getArticle(actor, articleId)

    if (extra.seo !== undefined && hasPermission(actor, 'seo.metadata.update')) {
      await saveSeo(article.websiteId, article.id, article.slug, article.title, seoInputSchema.parse(extra.seo))
    }

    // Saved apart from the text: a failure here keeps the article (no duplicate on retry) and is reported as a warning.
    let warning: string | undefined
    if (extra.serving !== undefined) {
      try {
        await service.updateArticleServing(actor, articleId, servingInputSchema.parse(extra.serving), requestId)
      } catch (error) {
        warning = toMessage(error)
      }
    }

    const publishedAt = extra.publishedAt ? z.string().datetime().parse(extra.publishedAt) : undefined

    if (intent === 'review' && article.status === 'DRAFT') {
      await service.submitForReview(actor, articleId, requestId)
    }
    if (intent === 'return' && article.status === 'IN_REVIEW') {
      await service.returnToWriter(actor, articleId, extra.reason ?? '', requestId)
    }
    // Pipeline rule: a writer who may publish still cannot approve their own post (except Quản trị viên).
    // Send it for review instead of failing half-way.
    const ownPost = selfApprovalBlocked(actor, { createdBy: article.createdBy })
    if (intent === 'publish' && ownPost && article.status !== 'PUBLISHED' && article.status !== 'APPROVED') {
      if (article.status === 'ARCHIVED' || article.status === 'SCHEDULED') await service.unpublish(actor, articleId, requestId)
      if (article.status !== 'IN_REVIEW') await service.submitForReview(actor, articleId, requestId)
      article = await service.getArticle(actor, articleId)
      revalidateNews(article.slug)
      return { ok: true, id: articleId, warning: `Đã lưu và gửi duyệt. ${SELF_APPROVAL_MESSAGE}` }
    }
    if (intent === 'publish') {
      if (article.status === 'PUBLISHED') {
        // The form works in whole minutes: ignore a "change" that is only the dropped seconds.
        const moved = publishedAt && (!article.publishedAt || Math.abs(Date.parse(publishedAt) - Date.parse(article.publishedAt)) >= 60_000)
        if (moved) await service.setPublishedAt(actor, articleId, publishedAt, requestId)
      } else {
        let status = article.status
        if (status === 'ARCHIVED' || status === 'SCHEDULED') {
          await service.unpublish(actor, articleId, requestId)
          status = 'DRAFT'
        }
        if (status === 'DRAFT') {
          await service.submitForReview(actor, articleId, requestId)
          status = 'IN_REVIEW'
        }
        if (status === 'IN_REVIEW') await service.approve(actor, articleId, requestId)
        await service.publish(actor, articleId, { publishedAt }, requestId)
      }
    }

    article = await service.getArticle(actor, articleId)
    revalidateNews(article.slug)
    return { ok: true, id: articleId, ...(warning ? { warning } : {}) }
  } catch (error) {
    return { ok: false, message: toMessage(error, input) }
  }
}

export async function unpublishNewsAction(id: string): Promise<NewsActionResult> {
  try {
    const actor = await resolveActor()
    await (await getContentService()).unpublish(actor, id, newRequestId())
    revalidateNews()
    return { ok: true }
  } catch (error) {
    return { ok: false, message: toMessage(error) }
  }
}

export async function deleteNewsAction(id: string): Promise<NewsActionResult> {
  try {
    const actor = await resolveActor()
    await (await getContentService()).deleteArticle(actor, id, newRequestId())
    revalidateNews()
    return { ok: true }
  } catch (error) {
    return { ok: false, message: toMessage(error) }
  }
}

export async function duplicateNewsAction(id: string): Promise<NewsActionResult> {
  try {
    const actor = await resolveActor()
    const copy = await (await getContentService()).duplicate(actor, id, newRequestId())
    revalidatePath('/admin/tin-tuc', 'layout')
    return { ok: true, id: copy.id }
  } catch (error) {
    return { ok: false, message: toMessage(error) }
  }
}

// Categories ----------------------------------------------------------------

export async function createNewsCategoryAction(input: Record<string, unknown>): Promise<NewsActionResult> {
  try {
    const actor = await resolveActor()
    const category = await (await getContentService()).createCategory(actor, categoryCreateSchema.parse(input), newRequestId())
    revalidateNews()
    return { ok: true, id: category.id }
  } catch (error) {
    return { ok: false, message: toMessage(error, input) }
  }
}

export async function updateNewsCategoryAction(id: string, input: Record<string, unknown>): Promise<NewsActionResult> {
  try {
    const actor = await resolveActor()
    await (await getContentService()).updateCategory(actor, id, categoryUpdateSchema.parse(input), newRequestId())
    revalidateNews()
    return { ok: true }
  } catch (error) {
    return { ok: false, message: toMessage(error, input) }
  }
}
