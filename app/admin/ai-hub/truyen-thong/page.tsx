import type { Metadata } from 'next'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { AiMarketingSettingsView } from '@/components/admin/ai-marketing/ai-marketing-settings-view'
import { AiMarketingRunsPanel } from '@/components/admin/ai-marketing/ai-marketing-runs'
import { aiMarketingClient, loadRuns, loadSourcesAndTopics } from '@/app/admin/ai-hub/truyen-thong/load'
import { cmsWebsiteId, getCmsPageContent } from '@/lib/cms/page-content'
import { AI_ASSISTANT_CMS_KEY, type AiAssistantContent } from '@/lib/ai-marketing/assistant-content'
import { aiMarketingBudgetUsd, aiMarketingConfigured } from '@/lib/ai-marketing/claude'
import { TelegramConnect } from '@/components/admin/ai-marketing/telegram-connect'
import { isLinked, mayApproveOnTelegram } from '@/lib/ai-marketing/telegram/links'
import { aiMarketingBudget } from '@/lib/ai-marketing/jobs'

export const metadata: Metadata = { title: 'Trợ lý truyền thông | Minh Việt Travel Admin' }
export const dynamic = 'force-dynamic'

/**
 * AI Hub › Trợ lý truyền thông: "Soạn ngay" per topic, recent runs with
 * their checks and sources (PR3), then the topics and approved websites
 * (PR2). Every draft lands in Tin tức as DRAFT; nothing is published here.
 */
export default async function AiMarketingPage() {
  const actor = await resolveActor()
  const canRun = hasPermission(actor, 'ai_marketing.run')
  const canManage = hasPermission(actor, 'ai_marketing.manage')
  if (!canRun && !canManage) return <AdminUnauthorized />
  const { ready, sources, topics } = await loadSourcesAndTopics()
  const [runs, budget, assistant] = ready
    ? await Promise.all([
        loadRuns(),
        aiMarketingBudget(await aiMarketingClient(), cmsWebsiteId()).catch(() => ({ spentUsd: 0, capUsd: aiMarketingBudgetUsd(), exhausted: false })),
        getCmsPageContent(AI_ASSISTANT_CMS_KEY) as unknown as Promise<AiAssistantContent>,
      ])
    : [[], { spentUsd: 0, capUsd: aiMarketingBudgetUsd(), exhausted: false }, null]
  const telegram = mayApproveOnTelegram(actor) ? { linked: await isLinked(actor.userId).catch(() => false) } : null
  return (
    <div className="space-y-8">
      {ready && assistant && (
        <AiMarketingRunsPanel
          runs={runs}
          budget={budget}
          autoRun={assistant.run.autoRun}
          draftsPerDay={assistant.run.draftsPerDay}
          configured={aiMarketingConfigured()}
          canEditSettings={hasPermission(actor, 'cms.page.update')}
        />
      )}
      {telegram && <TelegramConnect linked={telegram.linked} />}
      <AiMarketingSettingsView ready={ready} sources={sources} topics={topics} canManage={canManage} canRun={canRun && aiMarketingConfigured() && !budget.exhausted} />
    </div>
  )
}
