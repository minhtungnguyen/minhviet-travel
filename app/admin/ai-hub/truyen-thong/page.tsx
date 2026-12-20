import type { Metadata } from 'next'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { AiMarketingSettingsView } from '@/components/admin/ai-marketing/ai-marketing-settings-view'
import { loadSourcesAndTopics } from '@/app/admin/ai-hub/truyen-thong/load'

export const metadata: Metadata = { title: 'Trợ lý truyền thông | Minh Việt Travel Admin' }
export const dynamic = 'force-dynamic'

/**
 * AI Hub › Trợ lý truyền thông (PR2): the websites the AI may search and the
 * standing topics it writes about. The "Soạn bằng AI" button and the runs
 * list come with PR3; nothing here calls an AI or costs money.
 */
export default async function AiMarketingPage() {
  const actor = await resolveActor()
  const canRun = hasPermission(actor, 'ai_marketing.run')
  const canManage = hasPermission(actor, 'ai_marketing.manage')
  if (!canRun && !canManage) return <AdminUnauthorized />
  const { ready, sources, topics } = await loadSourcesAndTopics()
  return <AiMarketingSettingsView ready={ready} sources={sources} topics={topics} canManage={canManage} />
}
