import 'server-only'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { CmsService } from '@/modules/cms/application/cms.service'
import { SupabaseCmsRepository } from '@/modules/cms/infrastructure/cms.repository'
import type { CmsLifecycleStatus, CmsPage, CmsPageVersion } from '@/modules/cms/domain/types'
import { applyContentOverrides, type CmsSectionInput } from '@/lib/cms/page-overrides'
import { CMS_PAGES, type CmsPageDefinition, type CmsPageKey } from '@/lib/cms/page-registry'
import { CMS_PAGE_LOCALE, cmsWebsiteId } from '@/lib/cms/page-content'

export async function getCmsContext() {
  const client = await getServerSupabaseClient()
  const repository = new SupabaseCmsRepository(client)
  return { client, repository, service: new CmsService(repository, client, recordAuditLog) }
}

export type EditorState = {
  page: CmsPage | null
  latest: CmsPageVersion | null
  published: CmsPageVersion | null
  /** Seed + the latest version's sections: what the editor opens with. */
  content: Record<string, unknown>
  /** Top-level keys that differ from the seed in the latest version. */
  editedKeys: string[]
}

export async function loadEditorState(key: CmsPageKey): Promise<EditorState> {
  const def = CMS_PAGES[key] as unknown as CmsPageDefinition
  const seed = def.schema.parse(def.seed) as Record<string, unknown>
  const { repository } = await getCmsContext()
  const page = await repository.findPageBySlug(cmsWebsiteId(), CMS_PAGE_LOCALE, key)
  if (!page) return { page: null, latest: null, published: null, content: seed, editedKeys: [] }

  const versions = await repository.listVersions(page.id)
  const latest = versions[0] ?? null
  const published = versions.find((v) => v.isCurrent && v.status === 'PUBLISHED') ?? null
  if (!latest) return { page, latest, published, content: seed, editedKeys: [] }

  const sections = await repository.listSections(latest.id)
  const inputs: CmsSectionInput[] = await Promise.all(
    sections
      .sort((a, b) => a.position - b.position)
      .map(async (s) => ({
        sectionKey: s.sectionKey,
        blocks: (await repository.listBlocks(s.id)).sort((a, b) => a.position - b.position).map((b) => ({ config: b.config })),
      })),
  )
  const readOnly = new Set(def.readOnlyKeys ?? [])
  const { content, applied } = applyContentOverrides(def.schema, seed, inputs.filter((s) => !readOnly.has(s.sectionKey)), def.label)
  return { page, latest, published, content: content as Record<string, unknown>, editedKeys: applied }
}

export const STATUS_LABEL: Record<CmsLifecycleStatus, string> = {
  DRAFT: 'Bản nháp',
  IN_REVIEW: 'Đang chờ duyệt',
  APPROVED: 'Đã duyệt, chờ xuất bản',
  SCHEDULED: 'Đã lên lịch',
  PUBLISHED: 'Đang hiển thị trên web',
  ARCHIVED: 'Đã lưu trữ',
}
