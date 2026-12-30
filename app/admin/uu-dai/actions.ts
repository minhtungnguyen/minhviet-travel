'use server'

import { revalidatePath } from 'next/cache'
import { expirePublicData } from '@/shared/cache/public-data'
import { ZodError } from 'zod'
import { resolveActor, hasPermission } from '@/shared/auth/session'
import { newRequestId } from '@/shared/http/request-id'
import { getContentService } from '@/lib/content/get-content-service'
import { DEALS_BASE_PATH, DEAL_CATEGORY_SLUG, DEFAULT_DEAL_LANDING } from '@/lib/deals/deal-config'
import { articleCreateSchema, articleUpdateSchema } from '@/modules/content/schemas/content.schema'
import { dealLandingSchema } from '@/modules/content/schemas/deal.schema'
import { SELF_APPROVAL_MESSAGE, selfApprovalBlocked } from '@/lib/pipelines/evaluate'

export type DealActionResult = { ok: true; id?: string; warning?: string } | { ok: false; message: string }

/** What the editor wants after saving. */
export type DealIntent = 'draft' | 'review' | 'publish'

function toMessage(error: unknown): string {
  if (error instanceof ZodError) {
    const first = error.issues[0]
    return `Dữ liệu chưa hợp lệ ở "${first?.path.join('.')}": ${first?.message}`
  }
  const message = error instanceof Error ? error.message : 'Có lỗi xảy ra.'
  if (/already used/i.test(message)) return 'Đường dẫn (slug) này đã được dùng. Hãy đổi tiêu đề hoặc slug.'
  if (/publish/i.test(message) && /permission|requires/i.test(message)) return 'Tài khoản chưa có quyền đăng bài. Hãy gửi duyệt để quản lý đăng.'
  if (/saved by someone else/i.test(message)) return 'Có người vừa lưu ưu đãi này. Tải lại trang rồi sửa tiếp.'
  if (/column .*deal|landing/i.test(message)) return 'Database chưa có cột ưu đãi (migration 0023). Liên hệ kỹ thuật để chạy migration.'
  return message
}

function revalidateDeals() {
  expirePublicData('content')
  revalidatePath(DEALS_BASE_PATH, 'layout')
  revalidatePath('/tin-tuc', 'layout')
  revalidatePath('/') // homepage block "Ưu đãi đang chạy"
  revalidatePath('/sitemap.xml')
  revalidatePath('/admin/uu-dai', 'layout')
}

/**
 * Create or update a promotion, then move it along the workflow:
 * draft = just save; review = submit to a manager; publish = go live now
 * (walks DRAFT → IN_REVIEW → APPROVED → PUBLISHED, each step permission-checked
 * by the service and again by the database guard).
 */
export async function saveDealAction(id: string | null, input: Record<string, unknown>, intent: DealIntent): Promise<DealActionResult> {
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

    const article = await service.getArticle(actor, articleId)
    if (intent === 'review' && article.status === 'DRAFT') {
      await service.submitForReview(actor, articleId, requestId)
    }
    // Pipeline rule: nobody approves their own promotion except Quản trị viên → send it for review instead.
    if (intent === 'publish' && article.status !== 'PUBLISHED' && article.status !== 'APPROVED' && selfApprovalBlocked(actor, { createdBy: article.createdBy })) {
      if (article.status === 'ARCHIVED' || article.status === 'SCHEDULED') await service.unpublish(actor, articleId, requestId)
      if (article.status !== 'IN_REVIEW') await service.submitForReview(actor, articleId, requestId)
      revalidateDeals()
      return { ok: true, id: articleId, warning: `Đã lưu và gửi duyệt. ${SELF_APPROVAL_MESSAGE}` }
    }
    if (intent === 'publish' && article.status !== 'PUBLISHED') {
      let status = article.status
      if (status === 'DRAFT' || status === 'ARCHIVED') {
        if (status === 'ARCHIVED') await service.unpublish(actor, articleId, requestId)
        await service.submitForReview(actor, articleId, requestId)
        status = 'IN_REVIEW'
      }
      if (status === 'IN_REVIEW') {
        await service.approve(actor, articleId, requestId)
      }
      await service.publish(actor, articleId, {}, requestId)
    }

    revalidateDeals()
    return { ok: true, id: articleId }
  } catch (error) {
    return { ok: false, message: toMessage(error) }
  }
}

export async function unpublishDealAction(id: string): Promise<DealActionResult> {
  try {
    const actor = await resolveActor()
    await (await getContentService()).unpublish(actor, id, newRequestId())
    revalidateDeals()
    return { ok: true }
  } catch (error) {
    return { ok: false, message: toMessage(error) }
  }
}

export async function deleteDealAction(id: string): Promise<DealActionResult> {
  try {
    const actor = await resolveActor()
    await (await getContentService()).deleteArticle(actor, id, newRequestId())
    revalidateDeals()
    return { ok: true }
  } catch (error) {
    return { ok: false, message: toMessage(error) }
  }
}

/** Page texts + Zalo group link, stored on the `uu-dai` category. */
export async function saveDealLandingAction(categoryId: string, input: unknown): Promise<DealActionResult> {
  try {
    const actor = await resolveActor()
    const landing = dealLandingSchema.parse(input)
    await (await getContentService()).updateCategory(actor, categoryId, { landing }, newRequestId())
    revalidateDeals()
    return { ok: true }
  } catch (error) {
    return { ok: false, message: toMessage(error) }
  }
}

/** One-click setup when seeds/0015 has not been run: creates the Ưu đãi category. */
export async function createDealCategoryAction(websiteId: string): Promise<DealActionResult> {
  try {
    const actor = await resolveActor()
    if (!hasPermission(actor, 'content.taxonomy.manage')) return { ok: false, message: 'Cần quyền quản lý chuyên mục.' }
    const service = await getContentService()
    const category = await service.createCategory(
      actor,
      { websiteId, locale: 'vi', slug: DEAL_CATEGORY_SLUG, name: 'Ưu đãi', description: 'Chương trình khuyến mãi của Minh Việt Travel.', position: 9 },
      newRequestId(),
    )
    await service.updateCategory(actor, category.id, { landing: DEFAULT_DEAL_LANDING }, newRequestId())
    revalidateDeals()
    return { ok: true, id: category.id }
  } catch (error) {
    return { ok: false, message: toMessage(error) }
  }
}
