import type { Metadata } from 'next'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { ProgramList } from '@/components/admin/custom-tours/program-list'
import { loadProgramAdmin } from '@/app/admin/tour-doan/load'
import { hasPendingChanges, liveState } from '@/lib/custom-tour/program-ops'
import { hasPermission, resolveActor } from '@/shared/auth/session'

export const metadata: Metadata = { title: 'Tour đoàn thiết kế riêng | Minh Việt Travel Admin' }
export const dynamic = 'force-dynamic'

export default async function AdminCustomToursPage() {
  const actor = await resolveActor()
  if (!hasPermission(actor, 'cms.page.read')) return <AdminUnauthorized />

  const { stored, live } = await loadProgramAdmin()
  const liveBySlug = new Map(live.programs.map((p) => [p.slug, p]))
  return (
    <ProgramList
      rows={stored.programs.map((p) => ({
        slug: p.slug, title: p.title, route: p.route, duration: p.duration, days: p.days, region: p.region, audiences: p.audiences,
        image: p.image.src, show: p.show, featured: p.featured, state: liveState(p, liveBySlug.get(p.slug)), onWeb: liveBySlug.get(p.slug)?.show === true,
      }))}
      pinnedMode={stored.showcase.mode === 'pinned'}
      pending={hasPendingChanges(stored.programs, live.programs)}
      canUpdate={hasPermission(actor, 'cms.page.update')}
      canPublish={hasPermission(actor, 'cms.page.publish')}
    />
  )
}
