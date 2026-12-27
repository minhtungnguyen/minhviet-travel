'use server'

import { revalidatePath, updateTag } from 'next/cache'
import { resolveActor, hasPermission } from '@/shared/auth/session'
import { newRequestId } from '@/shared/http/request-id'
import { CMS_PAGES, cmsPageCacheTag, isCmsPageKey, type CmsPageDefinition } from '@/lib/cms/page-registry'
import { CMS_PAGE_LOCALE, cmsWebsiteId } from '@/lib/cms/page-content'
import { getCmsContext, loadEditorState } from '@/app/admin/noi-dung/load'
import { storePageDraft } from '@/app/admin/noi-dung/store'

export type SaveResult =
  | { ok: true; message: string }
  | { ok: false; message: string; errors?: { path: string; message: string }[] }

const fail = (error: unknown): SaveResult => ({
  ok: false,
  message: error instanceof Error ? error.message : 'Có lỗi xảy ra.',
})

/**
 * Saves the edited page as a DRAFT version. Only sections that differ
 * from the code seed are stored. A published version is never edited in
 * place: the first save after a publish starts a new draft, so visitors
 * keep seeing the published copy until "Xuất bản" is pressed.
 */
export async function savePageDraftAction(key: string, content: unknown): Promise<SaveResult> {
  try {
    if (!isCmsPageKey(key)) return { ok: false, message: 'Trang không hợp lệ.' }
    const def = CMS_PAGES[key] as unknown as CmsPageDefinition
    const actor = await resolveActor()
    if (!hasPermission(actor, 'cms.page.update')) return { ok: false, message: 'Bạn không có quyền sửa nội dung trang.' }

    // Sections with their own Admin screen keep what is stored now, so an old open tab cannot undo them.
    const managed = Object.keys(def.managedKeys ?? {})
    let next = content
    if (managed.length > 0) {
      const { content: current } = await loadEditorState(key)
      next = { ...(content as Record<string, unknown>), ...Object.fromEntries(managed.map((k) => [k, current[k]])) }
    }

    const built = await storePageDraft(actor, key, next)
    if (!built.ok) return { ok: false, message: 'Có ô chưa hợp lệ, xem các dòng báo đỏ.', errors: built.errors }

    revalidatePath(`/admin/noi-dung/${key}`)
    const n = built.changedKeys.length
    return { ok: true, message: n === 0 ? 'Đã lưu nháp (giống nội dung gốc).' : `Đã lưu nháp ${n} phần đã sửa.` }
  } catch (error) {
    return fail(error)
  }
}

/**
 * Puts the latest draft live. Walks DRAFT → IN_REVIEW → APPROVED →
 * PUBLISHED in one go for someone allowed to publish; someone with only
 * `cms.page.update` stops at "Đang chờ duyệt".
 */
export async function publishPageAction(key: string): Promise<SaveResult> {
  try {
    if (!isCmsPageKey(key)) return { ok: false, message: 'Trang không hợp lệ.' }
    const def = CMS_PAGES[key] as unknown as CmsPageDefinition
    const actor = await resolveActor()
    const { repository, service } = await getCmsContext()
    const requestId = newRequestId()
    const page = await repository.findPageBySlug(cmsWebsiteId(), CMS_PAGE_LOCALE, key)
    if (!page) return { ok: false, message: 'Chưa có bản nháp nào để xuất bản.' }
    const latest = (await repository.listVersions(page.id))[0]
    if (!latest || latest.status === 'PUBLISHED') return { ok: false, message: 'Không có bản nháp mới để xuất bản.' }

    let status = latest.status
    if (status === 'DRAFT') {
      await service.submitForReview(actor, latest.id, requestId)
      status = 'IN_REVIEW'
    }
    if (!hasPermission(actor, 'cms.page.publish')) {
      return { ok: true, message: 'Đã gửi duyệt. Người có quyền xuất bản sẽ đưa lên web.' }
    }
    if (status === 'IN_REVIEW') {
      await service.approve(actor, latest.id, requestId)
      status = 'APPROVED'
    }
    if (status === 'APPROVED' || status === 'SCHEDULED') {
      await service.publish(actor, latest.id, {}, requestId)
    }

    updateTag(cmsPageCacheTag(key))
    revalidatePath(def.path)
    revalidatePath(`/admin/noi-dung/${key}`)
    return { ok: true, message: 'Đã xuất bản. Trang trên web đã cập nhật.' }
  } catch (error) {
    return fail(error)
  }
}
