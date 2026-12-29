import type { Metadata } from 'next'
import type { SupabaseClient } from '@supabase/supabase-js'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { AiImportListView } from '@/components/admin/ai-import/ai-import-list-view'
import { breakerState, budgetState, failStaleJobs, hasLegacySourceFiles, listJobs } from '@/lib/ai-import/jobs'
import { aiImportConfigured, aiImportModel } from '@/lib/ai-import/claude'
import { toProductType } from '@/lib/ai-import/job-model'
import { MoveLegacyFilesCard } from '@/components/admin/ai-import/move-legacy-files-card'

export const metadata: Metadata = { title: 'Nhập bằng AI | Minh Việt Travel Admin' }
export const dynamic = 'force-dynamic'

export default async function AiImportPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const query = await searchParams
  const actor = await resolveActor()
  const canRun = hasPermission(actor, 'ai_import.run')
  const canApprove = hasPermission(actor, 'ai_import.approve')
  if (!canRun && !canApprove) return <AdminUnauthorized />
  const client = (await getServerSupabaseClient()) as unknown as SupabaseClient
  const first = await listJobs(client)
  let jobs = first.jobs
  if (first.ready && jobs.some((j) => j.status === 'processing')) {
    await failStaleJobs()
    jobs = (await listJobs(client)).jobs
  }
  const budget = first.ready ? await budgetState() : { spent: 0, budget: 0, left: 0, exhausted: false }
  const breaker = first.ready ? await breakerState() : { open: false, error: null, since: '' }
  const showMove = first.ready && hasPermission(actor, 'role.manage') && (await hasLegacySourceFiles())
  return (
    <>
      {showMove && <MoveLegacyFilesCard />}
      <AiImportListView
        ready={first.ready}
        configured={aiImportConfigured()}
        model={aiImportModel()}
        budget={budget}
        breaker={breaker}
        jobs={jobs}
        canRun={canRun}
        canApprove={canApprove}
        defaultType={toProductType(query.loai)}
      />
    </>
  )
}
