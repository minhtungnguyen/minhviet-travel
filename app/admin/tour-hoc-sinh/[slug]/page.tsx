import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { studentTourAdmin } from '@/app/admin/tour-hoc-sinh/admin'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { ProgramsTableMissing } from '@/components/admin/programs/table-not-ready'
import { StudentProgramEditor } from '@/components/admin/student-tours/student-program-editor'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { liveState } from '@/lib/programs/ops'
import { blankStudentProgram, copyOfStudentProgram } from '@/lib/student-tours/program-forms'
import { hasPermission, resolveActor } from '@/shared/auth/session'

export const metadata: Metadata = { title: 'Sửa chương trình học sinh | Minh Việt Travel Admin' }
export const dynamic = 'force-dynamic'

/** /admin/tour-hoc-sinh/new adds a programme; `?tu=<slug>` starts from a copy. */
export default async function AdminStudentTourEdit({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ tu?: string }> }) {
  const [{ slug }, { tu }] = await Promise.all([params, searchParams])
  const actor = await resolveActor()
  if (!hasPermission(actor, 'cms.page.read')) return <AdminUnauthorized />

  const [{ ready, programs }, page] = await Promise.all([studentTourAdmin.load(), getCmsPageContent('tour-hoc-sinh-sinh-vien')])
  if (!ready) return <ProgramsTableMissing heading="Tour học sinh, sinh viên" sql="SQL 0080" />
  const isNew = slug === 'new'
  const current = programs.find((p) => p.draft.slug === (isNew ? tu : slug) || (!isNew && p.id === slug))
  if ((!isNew || tu) && !current) notFound()

  return (
    <StudentProgramEditor
      key={isNew ? `new:${tu ?? ''}` : current!.id}
      id={isNew ? null : current!.id}
      version={isNew ? 0 : current!.version}
      initial={isNew ? (current ? copyOfStudentProgram(current.draft) : blankStudentProgram('')) : current!.draft}
      initialClientName={isNew ? '' : current!.clientName}
      state={isNew ? 'draft' : liveState(current!)}
      onWeb={!isNew && current!.onWeb}
      levels={page.levels.items.filter((l) => l.enabled).map((l) => ({ id: l.id, label: l.name }))}
      canUpdate={hasPermission(actor, 'cms.page.update')}
      canPublish={hasPermission(actor, 'cms.page.publish')}
    />
  )
}
