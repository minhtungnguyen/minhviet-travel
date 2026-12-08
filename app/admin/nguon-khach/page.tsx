import type { Metadata } from 'next'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { SourceReportView } from '@/components/admin/source-report/source-report-view'
import { loadSourceReportRows } from '@/app/admin/nguon-khach/load'
import { buildSourceReport, parseReportRange, rangeBounds } from '@/lib/leads/source-report'

export const metadata: Metadata = { title: 'Nguồn khách | Minh Việt Travel Admin' }
export const dynamic = 'force-dynamic'

export default async function AdminSourceReportPage({ searchParams }: { searchParams: Promise<{ ky?: string }> }) {
  const actor = await resolveActor()
  if (!hasPermission(actor, 'forms.submission.read')) return <AdminUnauthorized />
  const range = parseReportRange((await searchParams).ky)
  const now = new Date()
  const { leads, clicks, truncated } = await loadSourceReportRows(rangeBounds(range, now).from)
  return <SourceReportView report={buildSourceReport(leads, clicks, range, now)} range={range} truncated={truncated} />
}
