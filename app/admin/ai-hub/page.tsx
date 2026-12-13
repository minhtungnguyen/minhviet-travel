import type { Metadata } from 'next'
import type { SupabaseClient } from '@supabase/supabase-js'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { AiHubOverviewView } from '@/components/admin/ai-hub/ai-hub-overview'
import { budgetState, listJobs } from '@/lib/ai-import/jobs'
import { aiImportConfigured, aiImportModel } from '@/lib/ai-import/claude'
import { summarizeAiJobs } from '@/lib/ai-hub/overview'
import { AI_CAPABILITIES } from '@/lib/ai-hub/capabilities'

export const metadata: Metadata = { title: 'AI Hub | Minh Việt Travel Admin' }
export const dynamic = 'force-dynamic'

/**
 * AI Hub › Tổng quan (step S1, no migration): what AI the company runs,
 * what it costs this month against the cap, and what waits for review.
 * Reads only what the person may already see in Nhập bằng AI (same
 * permissions, same RLS); the monthly total reuses the budget check the
 * import worker already uses.
 */
export default async function AiHubPage() {
  const actor = await resolveActor()
  const canRun = hasPermission(actor, 'ai_import.run')
  const canApprove = hasPermission(actor, 'ai_import.approve')
  if (!canRun && !canApprove) return <AdminUnauthorized />

  const client = (await getServerSupabaseClient()) as unknown as SupabaseClient
  const { ready, jobs } = await listJobs(client)
  const budget = ready ? await budgetState() : { spent: 0, budget: 0, left: 0, exhausted: false }

  return (
    <AiHubOverviewView
      ready={ready}
      configured={aiImportConfigured()}
      model={aiImportModel()}
      budget={budget}
      overview={summarizeAiJobs(jobs)}
      capabilities={AI_CAPABILITIES}
      canApprove={canApprove}
    />
  )
}
