'use server'

import { revalidatePath, updateTag } from 'next/cache'
import { resolveActor, hasPermission } from '@/shared/auth/session'
import { newRequestId } from '@/shared/http/request-id'
import { buildDraftSections } from '@/lib/cms/page-draft'
import { CMS_PAGES, cmsPageCacheTag, isCmsPageKey, type CmsPageDefinition } from '@/lib/cms/page-registry'
import { CMS_PAGE_LOCALE, cmsWebsiteId } from '@/lib/cms/page-content'
import { getCmsContext } from '@/app/admin/noi-dung/load'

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

    const built = buildDraftSections(def.schema, def.schema.parse(def.seed), content, def.readOnlyKeys)
    if (!built.ok) return { ok: false, message: 'Có ô chưa hợp lệ, xem các dòng báo đỏ.', errors: built.errors }

    const { repository, service } = await getCmsContext()
    const requestId = newRequestId()
    let page = await repository.findPageBySlug(cmsWebsiteId(), CMS_PAGE_LOCALE, key)
    if (!page) {
      page = await service.createPage(
        actor,
        { websiteId: cmsWebsiteId(), locale: CMS_PAGE_LOCALE, pageType: def.pageType, slug: key },
        requestId,
      )
    }

    const latest = (await repository.listVersions(page.id))[0]
    if (latest && latest.status === 'DRAFT') {
      // Rewrite the open draft: drop its sections (blocks cascade), then store the new diff.
      for (const section of await repository.listSections(latest.id)) {
        await service.deleteSection(actor, section.id, requestId)
      }
      for (const section of built.sections) {
        const created = await service.createSection(actor, page.id, section.sectionKey, section.position, requestId)
        if (!created) throw new Error('Không tạo được section.')
        for (const block of section.blocks) {
          await service.createBlock(actor, created.id, block.blockDefinitionKey, block.position, block.config, requestId)
        }
      }
    } else {
      await service.createVersion(actor, page.id, { title: def.label, sections: built.sections }, requestId)
    }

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
