import 'server-only'
import type { ActorContext } from '@/shared/auth/session'
import { newRequestId } from '@/shared/http/request-id'
import { buildDraftSections, type BuildDraftResult } from '@/lib/cms/page-draft'
import { CMS_PAGES, type CmsPageDefinition, type CmsPageKey } from '@/lib/cms/page-registry'
import { CMS_PAGE_LOCALE, cmsWebsiteId } from '@/lib/cms/page-content'
import { getCmsContext } from '@/app/admin/noi-dung/load'

/**
 * Validates `content` and stores what differs from the seed as the page's
 * open draft (a new draft when the latest version is already live).
 * Callers check `cms.page.update` first; the service checks it again.
 */
export async function storePageDraft(actor: ActorContext, key: CmsPageKey, content: unknown): Promise<BuildDraftResult> {
  const def = CMS_PAGES[key] as unknown as CmsPageDefinition
  const built = buildDraftSections(def.schema, def.schema.parse(def.seed), content, def.readOnlyKeys)
  if (!built.ok) return built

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
  return built
}
