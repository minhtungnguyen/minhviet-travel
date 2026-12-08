import { NextResponse, type NextRequest } from 'next/server'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { newRequestId } from '@/shared/http/request-id'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { filterLeads, leadsToCsv, parseAssigneeFilter, parseLeadTab, parseSourceFilter } from '@/lib/leads/admin-leads'
import { listAdminLeads, listDealValues, listLeadAssignees, loadPipelineConfig } from '@/app/admin/leads/load'

export const dynamic = 'force-dynamic'

/** CSV of the list exactly as filtered on /admin/leads. Same permission as the page; every export is audit-logged. */
export async function GET(req: NextRequest) {
  let actor
  try {
    actor = await resolveActor()
  } catch {
    return new NextResponse('Vui lòng đăng nhập.', { status: 401 })
  }
  if (!hasPermission(actor, 'forms.submission.read')) return new NextResponse('Bạn không có quyền.', { status: 403 })

  const sp = req.nextUrl.searchParams
  const tab = parseLeadTab(sp.get('giai_doan'))
  // Rows are already limited by RLS to the leads this person may see (policies/0022).
  const [{ leads }, { names }, config] = await Promise.all([listAdminLeads(), listLeadAssignees(), loadPipelineConfig()])
  const assignee = parseAssigneeFilter(sp.get('phu_trach'))
  const rows = filterLeads(leads, tab, { unreadOnly: sp.get('chua_doc') === '1', query: (sp.get('q') ?? '').slice(0, 100), assignee, me: actor.userId, overdueOnly: sp.get('qua_han') === '1', source: parseSourceFilter(sp.get('nguon')), consentOnly: sp.get('dong_y') === '1' })

  // Deal value column only for CEO / sales managers / system admins (policies/0026).
  const canSeeValue = hasPermission(actor, 'sales.deal_value.manage')
  const values = canSeeValue ? await listDealValues(rows.map((l) => l.id)) : undefined

  await recordAuditLog({
    actorUserId: actor.userId,
    organizationId: actor.organizationId,
    websiteId: cmsWebsiteId(),
    action: 'lead.export',
    entityType: 'form_submission',
    requestId: newRequestId(),
    source: 'admin-ui',
    reason: `${rows.length} dòng, mục ${tab}, phụ trách ${assignee}${canSeeValue ? ', có giá trị dự kiến' : ''}`,
  })

  const day = new Date().toISOString().slice(0, 10)
  return new NextResponse(leadsToCsv(rows, names, { labels: config.labels, values }), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="yeu-cau-tu-van-${tab}-${day}.csv"`,
      'Cache-Control': 'no-store',
    },
  })
}
