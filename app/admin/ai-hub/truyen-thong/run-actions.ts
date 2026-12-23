'use server'

import { after } from 'next/server'
import { revalidatePath } from 'next/cache'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { newRequestId } from '@/shared/http/request-id'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { aiMarketingConfigured } from '@/lib/ai-marketing/claude'
import { aiMarketingBudget, failStaleAiMarketingJobs, processAiMarketingJob } from '@/lib/ai-marketing/jobs'
import { aiStoppedReason } from '@/lib/ai-hub/switches'
import { aiMarketingClient } from '@/app/admin/ai-hub/truyen-thong/load'
import type { AiMarketingActionResult } from '@/app/admin/ai-hub/truyen-thong/actions'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const PATH = '/admin/ai-hub/truyen-thong'

async function audit(actor: Awaited<ReturnType<typeof resolveActor>>, action: string, entityId: string, reason?: string) {
  await recordAuditLog({ actorUserId: actor.userId, organizationId: actor.organizationId, websiteId: cmsWebsiteId(), action, entityType: 'ai_marketing_job', entityId, requestId: newRequestId(), source: 'admin-ui', reason })
}

/** "Soạn ngay": queue one news draft for a topic and run it in the background (1–3 minutes). */
export async function runTopicNowAction(topicId: string): Promise<AiMarketingActionResult> {
  if (!UUID.test(topicId)) return { ok: false, message: 'Mã chủ đề không hợp lệ.' }
  try {
    const actor = await resolveActor()
    if (!hasPermission(actor, 'ai_marketing.run')) return { ok: false, message: 'Bạn không có quyền chạy Trợ lý truyền thông.' }
    if (!aiMarketingConfigured()) return { ok: false, message: 'Máy chủ chưa có khóa Claude API (ANTHROPIC_API_KEY).' }
    const db = await aiMarketingClient()
    const websiteId = cmsWebsiteId()
    const stopped = await aiStoppedReason('ai-marketing')
    if (stopped) return { ok: false, message: stopped }
    await failStaleAiMarketingJobs()
    const budget = await aiMarketingBudget(db, websiteId)
    if (budget.exhausted) return { ok: false, message: `Đã dùng hết ngân sách tháng (${budget.spentUsd.toFixed(2)}/${budget.capUsd} USD).` }
    const { data: topic, error: topicError } = await db.from('ai_marketing_topics').select('id, title, channels').eq('id', topicId).eq('website_id', websiteId).maybeSingle()
    if (topicError || !topic) return { ok: false, message: 'Không tìm thấy chủ đề.' }
    const { data: busy } = await db.from('ai_marketing_jobs').select('id').eq('topic_id', topicId).in('status', ['queued', 'processing']).limit(1)
    if (busy && busy.length) return { ok: false, message: 'Chủ đề này đang được soạn, đợi xong rồi bấm tiếp.' }
    const t = topic as { id: string; title: string; channels: string[] }
    const { data: job, error } = await db
      .from('ai_marketing_jobs')
      .insert({ website_id: websiteId, kind: 'news', topic_id: t.id, channels: t.channels?.length ? t.channels : ['web'] })
      .select('id')
      .single()
    if (error || !job) return { ok: false, message: error?.message || 'Không tạo được lượt chạy.' }
    const jobId = (job as { id: string }).id
    await audit(actor, 'ai_marketing.job.queued', jobId, t.title)
    after(() => processAiMarketingJob(jobId))
    revalidatePath(PATH)
    return { ok: true, message: 'Đã bắt đầu soạn. Khoảng 1–3 phút, tải lại trang để xem kết quả.' }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' }
  }
}

/** failed → queued (the DB guard allows the person who started it, or ai_marketing.manage). */
export async function retryJobAction(jobId: string): Promise<AiMarketingActionResult> {
  if (!UUID.test(jobId)) return { ok: false, message: 'Mã lượt chạy không hợp lệ.' }
  try {
    const actor = await resolveActor()
    if (!hasPermission(actor, 'ai_marketing.run')) return { ok: false, message: 'Bạn không có quyền chạy Trợ lý truyền thông.' }
    const stopped = await aiStoppedReason('ai-marketing')
    if (stopped) return { ok: false, message: stopped }
    const db = await aiMarketingClient()
    const budget = await aiMarketingBudget(db, cmsWebsiteId())
    if (budget.exhausted) return { ok: false, message: `Đã dùng hết ngân sách tháng (${budget.spentUsd.toFixed(2)}/${budget.capUsd} USD).` }
    const { data, error } = await db.from('ai_marketing_jobs').update({ status: 'queued' }).eq('id', jobId).eq('status', 'failed').select('id')
    if (error) return { ok: false, message: error.message }
    if (!data || data.length === 0) return { ok: false, message: 'Chỉ chạy lại được lượt bị lỗi.' }
    await audit(actor, 'ai_marketing.job.retried', jobId)
    after(() => processAiMarketingJob(jobId))
    revalidatePath(PATH)
    return { ok: true, message: 'Đang chạy lại.' }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' }
  }
}

/** Hide a run from the list (the draft article, if any, stays in Tin tức). */
export async function archiveJobAction(jobId: string): Promise<AiMarketingActionResult> {
  if (!UUID.test(jobId)) return { ok: false, message: 'Mã lượt chạy không hợp lệ.' }
  try {
    const actor = await resolveActor()
    if (!hasPermission(actor, 'ai_marketing.run') && !hasPermission(actor, 'ai_marketing.manage')) return { ok: false, message: 'Bạn không có quyền.' }
    const db = await aiMarketingClient()
    const { data, error } = await db.from('ai_marketing_jobs').update({ status: 'archived' }).eq('id', jobId).in('status', ['ready', 'failed', 'done']).select('id')
    if (error) return { ok: false, message: error.message }
    if (!data || data.length === 0) return { ok: false, message: 'Không lưu trữ được lượt này.' }
    await audit(actor, 'ai_marketing.job.archived', jobId)
    revalidatePath(PATH)
    return { ok: true, message: 'Đã ẩn khỏi danh sách.' }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' }
  }
}
