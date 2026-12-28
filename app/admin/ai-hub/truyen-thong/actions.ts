'use server'

import { revalidatePath } from 'next/cache'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { newRequestId } from '@/shared/http/request-id'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { parseSourceInput, parseTopicInput } from '@/lib/ai-marketing/config'
import { aiMarketingClient } from '@/app/admin/ai-hub/truyen-thong/load'

export type AiMarketingActionResult = { ok: boolean; message: string }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const PATH = '/admin/ai-hub/truyen-thong'
const NO_PERMISSION: AiMarketingActionResult = { ok: false, message: 'Bạn không có quyền sửa nguồn tin và chủ đề.' }

function failure(error: unknown): AiMarketingActionResult {
  const e = error as { code?: string; message?: string }
  if (e?.code === '23505') return { ok: false, message: 'Tên miền này đã có trong danh sách.' }
  if (e?.code === 'PGRST204' || e?.code === '42703') return { ok: false, message: 'Cần chạy file SQL 0074 (số ngày lấy tin theo chủ đề) trước khi lưu.' }
  return { ok: false, message: e?.message || 'Có lỗi xảy ra.' }
}

/** Every write: permission check here, RLS (policies/0037) in the database, then an audit line. */
async function write(action: string, entityType: string, run: (db: Awaited<ReturnType<typeof aiMarketingClient>>) => PromiseLike<{ data: unknown; error: unknown }>, okMessage: string, reason?: string): Promise<AiMarketingActionResult> {
  try {
    const actor = await resolveActor()
    if (!hasPermission(actor, 'ai_marketing.manage')) return NO_PERMISSION
    const { data, error } = await run(await aiMarketingClient())
    if (error) return failure(error)
    const rows = (Array.isArray(data) ? data : []) as { id: string }[]
    if (rows.length === 0) return { ok: false, message: 'Không tìm thấy mục này hoặc bạn không có quyền sửa.' }
    for (const r of rows) {
      await recordAuditLog({ actorUserId: actor.userId, organizationId: actor.organizationId, websiteId: cmsWebsiteId(), action, entityType, entityId: r.id, requestId: newRequestId(), source: 'admin-ui', reason })
    }
    revalidatePath(PATH)
    return { ok: true, message: okMessage }
  } catch (error) {
    return failure(error)
  }
}

export async function saveSourceAction(id: string | null, raw: { domain: string; name: string; tier: string; note: string }): Promise<AiMarketingActionResult> {
  const parsed = parseSourceInput(raw)
  if (!parsed.ok) return parsed
  const v = parsed.value
  const row = { domain: v.domain, name: v.name, tier: v.tier, note: v.note }
  if (id && !UUID.test(id)) return { ok: false, message: 'Mã nguồn không hợp lệ.' }
  return id
    ? write('ai_marketing.source.update', 'ai_marketing_source', (db) => db.from('ai_marketing_sources').update(row).eq('id', id).eq('website_id', cmsWebsiteId()).select('id'), 'Đã lưu nguồn.', v.domain)
    : write('ai_marketing.source.create', 'ai_marketing_source', (db) => db.from('ai_marketing_sources').insert({ ...row, website_id: cmsWebsiteId() }).select('id'), `Đã thêm ${v.domain}.`, v.domain)
}

export async function toggleSourceAction(id: string, isActive: boolean): Promise<AiMarketingActionResult> {
  if (!UUID.test(id)) return { ok: false, message: 'Mã nguồn không hợp lệ.' }
  return write('ai_marketing.source.toggle', 'ai_marketing_source', (db) => db.from('ai_marketing_sources').update({ is_active: isActive }).eq('id', id).eq('website_id', cmsWebsiteId()).select('id'), isActive ? 'Đã bật nguồn.' : 'Đã tắt nguồn: AI sẽ không tìm ở đây nữa.')
}

export async function deleteSourceAction(id: string): Promise<AiMarketingActionResult> {
  if (!UUID.test(id)) return { ok: false, message: 'Mã nguồn không hợp lệ.' }
  return write('ai_marketing.source.delete', 'ai_marketing_source', (db) => db.from('ai_marketing_sources').delete().eq('id', id).eq('website_id', cmsWebsiteId()).select('id'), 'Đã xóa nguồn.')
}

export async function saveTopicAction(
  id: string | null,
  raw: { title: string; brief: string; productArea: string; linkPath: string; postsPerWeek: string; newsMaxAgeDays: string; channels: string[] },
): Promise<AiMarketingActionResult> {
  const parsed = parseTopicInput(raw)
  if (!parsed.ok) return parsed
  const v = parsed.value
  const row = { title: v.title, brief: v.brief, product_area: v.productArea, link_path: v.linkPath, posts_per_week: v.postsPerWeek, news_max_age_days: v.newsMaxAgeDays, channels: v.channels }
  if (id && !UUID.test(id)) return { ok: false, message: 'Mã chủ đề không hợp lệ.' }
  return id
    ? write('ai_marketing.topic.update', 'ai_marketing_topic', (db) => db.from('ai_marketing_topics').update(row).eq('id', id).eq('website_id', cmsWebsiteId()).select('id'), 'Đã lưu chủ đề.', v.title)
    : write('ai_marketing.topic.create', 'ai_marketing_topic', (db) => db.from('ai_marketing_topics').insert({ ...row, website_id: cmsWebsiteId(), sort_order: 999 }).select('id'), 'Đã thêm chủ đề.', v.title)
}

export async function toggleTopicAction(id: string, isActive: boolean): Promise<AiMarketingActionResult> {
  if (!UUID.test(id)) return { ok: false, message: 'Mã chủ đề không hợp lệ.' }
  return write('ai_marketing.topic.toggle', 'ai_marketing_topic', (db) => db.from('ai_marketing_topics').update({ is_active: isActive }).eq('id', id).eq('website_id', cmsWebsiteId()).select('id'), isActive ? 'Đã bật chủ đề.' : 'Đã tạm dừng chủ đề.')
}

export async function deleteTopicAction(id: string): Promise<AiMarketingActionResult> {
  if (!UUID.test(id)) return { ok: false, message: 'Mã chủ đề không hợp lệ.' }
  return write('ai_marketing.topic.delete', 'ai_marketing_topic', (db) => db.from('ai_marketing_topics').delete().eq('id', id).eq('website_id', cmsWebsiteId()).select('id'), 'Đã xóa chủ đề.')
}
