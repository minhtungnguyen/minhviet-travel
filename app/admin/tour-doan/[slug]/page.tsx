import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { ProgramEditor } from '@/components/admin/custom-tours/program-editor'
import { loadProgramAdmin } from '@/app/admin/tour-doan/load'
import { blankProgram, copyOfProgram, liveState } from '@/lib/custom-tour/program-ops'
import { hasPermission, resolveActor } from '@/shared/auth/session'

export const metadata: Metadata = { title: 'Sửa chương trình tour đoàn | Minh Việt Travel Admin' }
export const dynamic = 'force-dynamic'

/** /admin/tour-doan/new adds a programme; `?tu=<slug>` starts from a copy. */
export default async function AdminCustomTourEdit({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ tu?: string }> }) {
  const [{ slug }, { tu }] = await Promise.all([params, searchParams])
  const actor = await resolveActor()
  if (!hasPermission(actor, 'cms.page.read')) return <AdminUnauthorized />

  const { stored, live } = await loadProgramAdmin()
  const isNew = slug === 'new'
  const current = stored.programs.find((p) => p.slug === (isNew ? tu : slug))
  if ((!isNew || tu) && !current) notFound()

  const onWeb = live.programs.find((p) => p.slug === slug)
  return (
    <ProgramEditor
      key={isNew ? `new:${tu ?? ''}` : slug}
      slug={isNew ? null : slug}
      initial={isNew ? (current ? copyOfProgram(current) : blankProgram()) : current!}
      state={isNew ? 'pending' : liveState(current!, onWeb)}
      onWeb={onWeb?.show === true}
      canUpdate={hasPermission(actor, 'cms.page.update')}
      canPublish={hasPermission(actor, 'cms.page.publish')}
    />
  )
}
