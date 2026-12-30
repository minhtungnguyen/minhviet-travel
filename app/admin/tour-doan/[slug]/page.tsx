import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { ProgramsTableMissing } from '@/components/admin/programs/table-not-ready'
import { ProgramEditor } from '@/components/admin/custom-tours/program-editor'
import { customTourAdmin } from '@/app/admin/tour-doan/admin'
import { blankProgram, copyOfProgram } from '@/lib/custom-tour/program-ops'
import { liveState } from '@/lib/programs/ops'
import { hasPermission, resolveActor } from '@/shared/auth/session'

export const metadata: Metadata = { title: 'Sửa chương trình tour đoàn | Minh Việt Travel Admin' }
export const dynamic = 'force-dynamic'

/** /admin/tour-doan/new adds a programme; `?tu=<slug>` starts from a copy. */
export default async function AdminCustomTourEdit({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ tu?: string }> }) {
  const [{ slug }, { tu }] = await Promise.all([params, searchParams])
  const actor = await resolveActor()
  if (!hasPermission(actor, 'cms.page.read')) return <AdminUnauthorized />

  const { ready, programs } = await customTourAdmin.load()
  if (!ready) return <ProgramsTableMissing heading="Tour đoàn thiết kế riêng" sql="SQL 0078" />
  const isNew = slug === 'new'
  const current = programs.find((p) => p.draft.slug === (isNew ? tu : slug) || (!isNew && p.id === slug))
  if ((!isNew || tu) && !current) notFound()

  return (
    <ProgramEditor
      key={isNew ? `new:${tu ?? ''}` : current!.id}
      id={isNew ? null : current!.id}
      version={isNew ? 0 : current!.version}
      initial={isNew ? (current ? copyOfProgram(current.draft) : blankProgram()) : current!.draft}
      initialClientName={isNew ? '' : current!.clientName}
      state={isNew ? 'draft' : liveState(current!)}
      onWeb={!isNew && current!.onWeb}
      canUpdate={hasPermission(actor, 'cms.page.update')}
      canPublish={hasPermission(actor, 'cms.page.publish')}
    />
  )
}
