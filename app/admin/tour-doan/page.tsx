import type { Metadata } from 'next'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { LoadPrograms, ProgramsTableMissing } from '@/components/admin/programs/table-not-ready'
import { loadBuiltInProgramsAction } from '@/app/admin/tour-doan/actions'
import { sampleProgramsSeed } from '@/lib/custom-tour/sample-programs-seed'
import { ProgramList } from '@/components/admin/custom-tours/program-list'
import { customTourAdmin } from '@/app/admin/tour-doan/admin'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { liveState } from '@/lib/programs/ops'
import { hasPermission, resolveActor } from '@/shared/auth/session'

export const metadata: Metadata = { title: 'Tour đoàn thiết kế riêng | Minh Việt Travel Admin' }
export const dynamic = 'force-dynamic'

export default async function AdminCustomToursPage() {
  const actor = await resolveActor()
  if (!hasPermission(actor, 'cms.page.read')) return <AdminUnauthorized />

  const [{ ready, programs }, page] = await Promise.all([customTourAdmin.load(), getCmsPageContent('chuong-trinh-mau')])
  if (!ready) return <ProgramsTableMissing heading="Tour đoàn thiết kế riêng" sql="SQL 0078" />
  if (programs.length === 0) return <LoadPrograms heading="Tour đoàn thiết kế riêng" action={loadBuiltInProgramsAction} count={sampleProgramsSeed.length} canPublish={hasPermission(actor, 'cms.page.publish')} />
  const canPublish = hasPermission(actor, 'cms.page.publish')
  return (
    <ProgramList
      missingBuiltIns={canPublish ? await customTourAdmin.countMissingBuiltIns() : 0}
      rows={programs.map((r) => ({
        id: r.id, slug: r.draft.slug, title: r.draft.title, detail: `${r.draft.duration} · ${r.draft.region} · ${r.draft.audiences.join(', ')}`, search: r.draft.route,
        filters: { region: [r.draft.region], audience: r.draft.audiences }, image: r.draft.image.src, featured: r.draft.featured, clientName: r.clientName, state: liveState(r), onWeb: r.onWeb,
      }))}
      priced={programs.filter((r) => r.draft.referencePrice).length}
      pinnedMode={page.showcase.mode === 'pinned'}
      canUpdate={hasPermission(actor, 'cms.page.update')}
      canPublish={canPublish}
      canImport={hasPermission(actor, 'ai_import.run')}
    />
  )
}
