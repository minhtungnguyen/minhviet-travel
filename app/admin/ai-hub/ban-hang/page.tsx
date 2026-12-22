import type { Metadata } from 'next'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { AdminUnauthorized } from '@/components/admin/admin-unauthorized'
import { QuickReply } from '@/components/admin/sales-assistant/quick-reply'
import { SalesRequestList } from '@/components/admin/sales-assistant/request-list'
import { getCmsPageContent } from '@/lib/cms/page-content'
import { aiStoppedReason } from '@/lib/ai-hub/switches'
import { sharedLogSpend } from '@/lib/ai-hub/run-log'
import { todayInVietnam } from '@/lib/group-tours/derive'
import { SALES_ASSISTANT_CMS_KEY, type SalesAssistantContent } from '@/lib/sales-assistant/assistant-content'
import { changedOptions } from '@/lib/sales-assistant/catalog'
import { loadCatalog } from '@/lib/sales-assistant/catalog-source'
import { loadLeadForReply, loadSalesRequest, loadSalesRequests } from '@/app/admin/ai-hub/ban-hang/load'

export const metadata: Metadata = { title: 'Trợ lý bán hàng | Minh Việt Travel Admin' }
export const dynamic = 'force-dynamic'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const idOf = (v: string | string[] | undefined) => (typeof v === 'string' && UUID.test(v) ? v : null)

/**
 * AI Hub › Trợ lý bán hàng, phần "Trả lời nhanh" (owner 23/12/2026): staff
 * pastes what the customer wrote, gets real products and a draft, edits, copies
 * and sends it themselves. `?lead=` starts from a lead, `?id=` reopens one.
 */
export default async function SalesAssistantPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const actor = await resolveActor()
  if (!hasPermission(actor, 'sales_assistant.run')) return <AdminUnauthorized />
  const params = await searchParams
  const { ready, requests } = await loadSalesRequests(actor.userId)
  if (!ready) {
    return (
      <div className="max-w-3xl space-y-3">
        <h1 className="font-display text-2xl font-bold text-foreground">Trợ lý bán hàng</h1>
        <p className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">Tính năng này chưa bật trên hệ thống: cần chạy file SQL 0059, 0042 và 0068 trước. Các phần khác của Admin vẫn dùng bình thường.</p>
      </div>
    )
  }
  const opened = idOf(params.id) ? await loadSalesRequest(idOf(params.id)!, actor.userId) : null
  const leadId = opened?.leadId ?? idOf(params.lead)
  const [lead, stopped, spend, content] = await Promise.all([leadId ? loadLeadForReply(leadId) : null, aiStoppedReason('ai-sale'), sharedLogSpend('ai-sale'), getCmsPageContent(SALES_ASSISTANT_CMS_KEY) as unknown as Promise<SalesAssistantContent>])
  // Prices cannot be read right now: nothing to compare with here, and marking it sent checks again.
  const catalog = opened?.suggestion && !opened.sentAt ? await loadCatalog().catch(() => null) : null
  const changed = catalog && opened?.suggestion && opened.need ? changedOptions(opened.suggestion.options, catalog, opened.need, todayInVietnam()) : []

  return (
    <div className="max-w-6xl space-y-6">
      <header>
        <h1 className="font-display text-2xl font-bold text-foreground">Trợ lý bán hàng</h1>
        <p className="mt-1 text-sm text-muted-foreground">Dán tin của khách, xem gợi ý, sửa rồi tự gửi. AI không gửi tin thay anh/chị.</p>
      </header>
      {/* A new key per request: opening another one starts a clean screen. */}
      <QuickReply key={opened?.id ?? leadId ?? 'new'} opened={opened} lead={lead} stopped={stopped} changed={changed} bannedPhrases={content.writing.bannedPhrases} canEditWriting={hasPermission(actor, 'cms.page.update')} />
      <SalesRequestList requests={requests} spend={spend} />
    </div>
  )
}
