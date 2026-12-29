import type { Metadata } from 'next'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { LoadBuiltIn } from '@/components/admin/custom-tours/load-built-in'
import { sampleProgramsSeed } from '@/lib/custom-tour/sample-programs-seed'
import { ProgramList } from '@/components/admin/custom-tours/program-list'
import { countMissingBuiltIns, loadProgramAdmin } from '@/app/admin/tour-doan/load'
import { ProgramsTableMissing } from '@/components/admin/custom-tours/table-missing'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { liveState } from '@/lib/custom-tour/program-ops'
import { hasPermission, resolveActor } from '@/shared/auth/session'

export const metadata: Metadata = { title: 'Tour đoàn thiết kế riêng | Minh Việt Travel Admin' }
export const dynamic = 'force-dynamic'

export default async function AdminCustomToursPage() {
  const actor = await resolveActor()
  if (!hasPermission(actor, 'cms.page.read')) return <AdminUnauthorized />

  const [{ ready, programs }, page] = await Promise.all([loadProgramAdmin(), getCmsPageContent('chuong-trinh-mau')])
  if (!ready) return <ProgramsTableMissing />
  if (programs.length === 0) return <LoadBuiltIn count={sampleProgramsSeed.length} canPublish={hasPermission(actor, 'cms.page.publish')} />
  const canPublish = hasPermission(actor, 'cms.page.publish')
  return (
    <ProgramList
      missingBuiltIns={canPublish ? await countMissingBuiltIns() : 0}
      rows={programs.map((r) => ({
        id: r.id, slug: r.draft.slug, title: r.draft.title, route: r.draft.route, duration: r.draft.duration, region: r.draft.region,
        audiences: r.draft.audiences, image: r.draft.image.src, featured: r.draft.featured, clientName: r.clientName,
        hasPrice: Boolean(r.draft.referencePrice), state: liveState(r), onWeb: r.onWeb,
      }))}
      pinnedMode={page.showcase.mode === 'pinned'}
      canUpdate={hasPermission(actor, 'cms.page.update')}
      canPublish={canPublish}
      canImport={hasPermission(actor, 'ai_import.run')}
    />
  )
}
