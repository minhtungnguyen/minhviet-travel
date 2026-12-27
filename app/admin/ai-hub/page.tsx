import type { Metadata } from 'next'
import type { SupabaseClient } from '@supabase/supabase-js'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { getAdminSupabaseClient } from '@/shared/supabase/admin-client'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { AiHubOverviewView } from '@/components/admin/ai-hub/ai-hub-overview'
import { aiImportConfigured, aiImportModel } from '@/lib/ai-import/claude'
import { monthlyCosts } from '@/lib/ai-hub/overview'
import { coreProductCards, punctuality, recentLog, scheduleText, teamRows, waitingGroups } from '@/lib/ai-hub/control-room'
import { kpiTable } from '@/lib/ai-hub/kpi'
import { AI_CONTROL_PERMISSION, AI_HUB_PERMISSIONS, AI_WORKERS, SCHEDULES, sharedAiLimitUsd } from '@/lib/ai-hub/registry'
import { loadJobRuns, loadWorkers } from '@/lib/ai-hub/sources'
import { loadAiSwitches } from '@/lib/ai-hub/switches'
import { AI_CAPABILITIES } from '@/lib/ai-hub/capabilities'
import { loadPendingShares } from '@/app/admin/ai-hub/load'

export const metadata: Metadata = { title: 'AI Hub | Minh Việt Travel Admin' }
export const dynamic = 'force-dynamic'

/**
 * AI Hub › Tổng quan = one screen for every AI in lib/ai-hub/registry.ts
 * (owner 22/12/2026, no migration): cost against the shared Claude limit, who
 * runs on time, the four core products and what waits for a person.
 * Each AI shows only to people who may already open its own page (same
 * permissions, same RLS); the others are left out, never shown as 0. Only the
 * total cost counts every AI, because the limit is shared.
 */
export default async function AiHubPage() {
  const actor = await resolveActor()
  const can = (permission: string) => hasPermission(actor, permission)
  if (!AI_HUB_PERMISSIONS.some(can)) return <AdminUnauthorized />

  const client = (await getServerSupabaseClient()) as unknown as SupabaseClient
  const admin = getAdminSupabaseClient() as unknown as SupabaseClient
  const board = await loadAiSwitches()
  const [workers, shares, jobRuns] = await Promise.all([loadWorkers(client, admin, can, board), can('share_kit.approve') ? loadPendingShares(client) : [], loadJobRuns(admin)])

  return (
    <AiHubOverviewView
      switches={board}
      canControl={board.ready && can(AI_CONTROL_PERMISSION)}
      configured={aiImportConfigured()}
      model={aiImportModel()}
      cost={{ spent: workers.reduce((n, w) => n + w.spend.spentUsd, 0), limit: sharedAiLimitUsd() }}
      capEnvs={AI_WORKERS.map((w) => w.cap.env)}
      months={monthlyCosts(workers.flatMap((w) => w.report?.runs ?? []))}
      kpi={kpiTable(workers)}
      team={teamRows(workers, SCHEDULES)}
      products={coreProductCards(workers)}
      waiting={[...waitingGroups(workers), ...shares]}
      jobs={SCHEDULES.filter((s) => !s.ai).map((s) => {
        const lastRun = jobRuns[s.key] ?? null
        return { key: s.key, name: s.name, detail: s.detail, schedule: scheduleText(s), lastRun, state: punctuality(s, lastRun ? [lastRun] : []) }
      })}
      log={recentLog(workers)}
      capabilities={AI_CAPABILITIES}
    />
  )
}
