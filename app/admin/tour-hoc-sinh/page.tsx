import type { Metadata } from 'next'
import { loadStudentProgramsAction } from '@/app/admin/tour-hoc-sinh/actions'
import { studentTourAdmin } from '@/app/admin/tour-hoc-sinh/admin'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { LoadPrograms, ProgramsTableMissing } from '@/components/admin/programs/table-not-ready'
import { StudentProgramList } from '@/components/admin/student-tours/student-program-list'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { liveState } from '@/lib/programs/ops'
import { hasPermission, resolveActor } from '@/shared/auth/session'

const HEADING = 'Tour học sinh, sinh viên'
export const metadata: Metadata = { title: `${HEADING} | Minh Việt Travel Admin` }
export const dynamic = 'force-dynamic'

export default async function AdminStudentToursPage() {
  const actor = await resolveActor()
  if (!hasPermission(actor, 'cms.page.read')) return <AdminUnauthorized />

  const [{ ready, programs }, page] = await Promise.all([studentTourAdmin.load(), getCmsPageContent('tour-hoc-sinh-sinh-vien')])
  if (!ready) return <ProgramsTableMissing heading={HEADING} sql="SQL 0080" />
  const canPublish = hasPermission(actor, 'cms.page.publish')
  if (programs.length === 0) return <LoadPrograms heading={HEADING} action={loadStudentProgramsAction} count={page.programs.items.length} canPublish={canPublish} />
  return (
    <StudentProgramList
      missingBuiltIns={canPublish ? await studentTourAdmin.countMissingBuiltIns() : 0}
      levels={page.levels.items.filter((l) => l.enabled).map((l) => ({ id: l.id, label: l.name }))}
      rows={programs.map((r) => ({
        id: r.id, slug: r.draft.slug, title: r.draft.title, detail: [r.draft.duration, r.draft.grades, r.draft.route].filter(Boolean).join(' · '), search: `${r.draft.route} ${r.draft.grades}`,
        filters: { level: [r.draft.level], tone: [r.draft.tone] }, group: r.draft.level, image: r.draft.cover.src, featured: r.draft.featured, clientName: r.clientName, state: liveState(r), onWeb: r.onWeb,
      }))}
      canUpdate={hasPermission(actor, 'cms.page.update')}
      canPublish={canPublish}
      canImport={hasPermission(actor, 'ai_import.run')}
    />
  )
}
