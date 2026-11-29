import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { PageContentEditor } from '@/components/admin/content-editor/page-content-editor'
import { isCmsPageKey } from '@/lib/cms/page-registry'
import { isHomepageCmsEnabled } from '@/lib/cms/homepage-cache'
import { loadEditorState, STATUS_LABEL } from '@/app/admin/noi-dung/load'

export const metadata: Metadata = { title: 'Sửa nội dung trang | Minh Việt Travel Admin' }
export const dynamic = 'force-dynamic'

export default async function AdminPageContentEdit({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params
  if (!isCmsPageKey(key)) notFound()
  const actor = await resolveActor()
  if (!hasPermission(actor, 'cms.page.read')) return <AdminUnauthorized />

  const state = await loadEditorState(key)
  const statusLabel = state.published ? STATUS_LABEL.PUBLISHED : 'Đang dùng nội dung gốc'
  const hasUnpublishedDraft = Boolean(state.latest && state.latest.status !== 'PUBLISHED' && state.latest.status !== 'ARCHIVED')
  const notice =
    key === 'home' && !isHomepageCmsEnabled()
      ? 'Trang chủ trên web đang bị khóa về nội dung mặc định (CMS_HOMEPAGE_SOURCE=seed). Bạn vẫn soạn và xuất bản được; nội dung sẽ hiện khi bỏ khóa.'
      : undefined

  return (
    <PageContentEditor
      key={state.latest?.id ?? 'seed'}
      pageKey={key}
      initialContent={state.content}
      editedKeys={state.editedKeys}
      statusLabel={statusLabel}
      hasUnpublishedDraft={hasUnpublishedDraft}
      canUpdate={hasPermission(actor, 'cms.page.update')}
      canPublish={hasPermission(actor, 'cms.page.publish')}
      notice={notice}
    />
  )
}
