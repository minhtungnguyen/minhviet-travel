import type { Metadata } from 'next'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { ShareKitView, parseShareTab } from '@/components/admin/share-kit/share-kit-view'
import { listShareKitPosts, listStaffNames } from '@/app/admin/chia-se/load'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { SHARE_KIT_CMS_KEY } from '@/lib/share-kit/share-kit-content'
import { listShareSources } from '@/lib/share-kit/sources'

export const metadata: Metadata = { title: 'Chia sẻ mạng xã hội | Minh Việt Travel Admin' }
export const dynamic = 'force-dynamic'

export default async function AdminShareKitPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const actor = await resolveActor()
  const canCreate = hasPermission(actor, 'share_kit.create')
  const canApprove = hasPermission(actor, 'share_kit.approve')
  if (!canCreate && !canApprove) return <AdminUnauthorized />
  const { ready, scheduleReady, posts } = await listShareKitPosts()
  const [names, sources, content] = await Promise.all([
    listStaffNames(posts.flatMap((p) => [p.createdBy, p.reviewedBy, p.sharedBy])),
    canCreate ? listShareSources() : Promise.resolve({ article: [], group_tour: [], deal: [] }),
    getCmsPageContent(SHARE_KIT_CMS_KEY),
  ])
  // Approvers land on what waits for them; writers on what is ready to post.
  const tab = parseShareTab((await searchParams).tab, canApprove && posts.some((p) => p.status === 'pending') ? 'cho-duyet' : posts.some((p) => p.status === 'approved') ? 'cho-dang' : 'dang-soan')
  return (
    <ShareKitView
      ready={ready}
      scheduleReady={scheduleReady}
      posts={posts}
      names={names}
      tab={tab}
      sources={sources}
      codeLines={content.codeLines}
      actor={{ userId: actor.userId, canCreate, canApprove, isSuperAdmin: actor.roles.includes('SUPER_ADMIN') }}
    />
  )
}
