'use server'

import { after } from 'next/server'
import { revalidatePath } from 'next/cache'
import type { SupabaseClient } from '@supabase/supabase-js'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { newRequestId } from '@/shared/http/request-id'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { GroupTourService } from '@/modules/group-tours/application/group-tour.service'
import { GroupTourRepository } from '@/modules/group-tours/infrastructure/group-tour.repository'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { GROUP_TOUR_IMPORT_FORMAT } from '@/lib/group-tours/import-format'
import { slugify } from '@/lib/group-tours/slugify'
import { aiExtractionSchema } from '@/lib/ai-import/group-tours/ai-schema'
import { DA_NANG_MARKUP, countFlags, type MarkupRule } from '@/lib/ai-import/group-tours/checks'
import { breakerState, budgetState, existingTourRefs, getJob, processJob, runChecks } from '@/lib/ai-import/jobs'
import { checkClaudeConnection } from '@/lib/ai-import/claude'
import { AI_ERROR_LABEL, aiErrorHint, canRetryAfter } from '@/lib/ai-import/errors'
import { flagKey, vietnamToday, type JobOptions } from '@/lib/ai-import/job-model'
import { AI_IMPORT_PIPELINE } from '@/lib/pipelines/definitions'
import { checkReason, findAction } from '@/lib/pipelines/evaluate'

export type AiImportActionResult = {
  ok: boolean
  message: string
  tourIds?: string[]
  /** Set when the action needs an explicit "yes, spend again" before it runs. */
  needsConfirm?: boolean
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function session() {
  return (await getServerSupabaseClient()) as unknown as SupabaseClient
}

/** Trigger messages (migration 0046) are Vietnamese already. */
function failure(error: unknown): AiImportActionResult {
  const text = error instanceof Error ? error.message : typeof error === 'object' && error && 'message' in error ? String((error as { message: unknown }).message) : ''
  return { ok: false, message: text || 'Có lỗi xảy ra.' }
}

async function audit(actor: Awaited<ReturnType<typeof resolveActor>>, action: string, entityId: string, reason?: string) {
  await recordAuditLog({
    actorUserId: actor.userId,
    organizationId: actor.organizationId,
    websiteId: cmsWebsiteId(),
    action,
    entityType: 'ai_import_job',
    entityId,
    requestId: newRequestId(),
    source: 'admin-ui',
    reason,
  })
}

function refresh(id?: string) {
  revalidatePath('/admin/nhap-ai')
  if (id) revalidatePath(`/admin/nhap-ai/${id}`)
}

/** Rough cost of one more reading: the average of earlier readings of this job. */
function perReadingUsd(costUsd: number, attempts: number) {
  return attempts > 0 ? costUsd / attempts : costUsd
}

/**
 * "Chạy lại": AI reads the files again.
 * - Refused while the "cầu dao" is open (config fault) or the budget is spent:
 *   it would only fail again.
 * - A job that already has a paid result (ready / rejected) asks first, with
 *   the expected cost, because the current draft and its corrections are replaced.
 */
export async function rerunJobAction(id: string, options: { confirmCost?: boolean } = {}): Promise<AiImportActionResult> {
  try {
    if (!UUID.test(id)) return { ok: false, message: 'Mã việc không hợp lệ.' }
    const actor = await resolveActor()
    const canApprove = hasPermission(actor, 'ai_import.approve')
    if (!hasPermission(actor, 'ai_import.run') && !canApprove) return { ok: false, message: 'Bạn không có quyền.' }
    const [breaker, budget] = await Promise.all([breakerState(), budgetState()])
    if (!canRetryAfter({ breakerOpen: breaker.open, budgetExhausted: budget.exhausted })) {
      const reason = breaker.open && breaker.error ? aiErrorHint(breaker.error, canApprove) : 'Đã dùng hết hạn mức AI tháng này.'
      return { ok: false, message: `Chưa chạy lại được. ${reason}` }
    }
    const client = await session()
    const job = await getJob(client, id)
    if (!job) return { ok: false, message: 'Không tìm thấy việc nhập.' }
    if ((job.status === 'ready' || job.status === 'rejected') && job.costUsd > 0 && !options.confirmCost) {
      return {
        ok: false,
        needsConfirm: true,
        message: `Đọc lại sẽ gọi AI thêm một lần, tốn khoảng ${perReadingUsd(job.costUsd, job.attempts).toFixed(3)} USD. Bản nháp hiện tại và mọi chỗ đã sửa sẽ bị thay bằng kết quả mới.`,
      }
    }
    const { error } = await client.from('ai_import_jobs').update({ status: 'queued' }).eq('id', id)
    if (error) return failure(error)
    await audit(actor, 'ai_import.rerun', id, job.errorInfo ? `sau ${AI_ERROR_LABEL[job.errorInfo.category]} (${job.errorInfo.code})` : undefined)
    after(() => processJob(id))
    refresh(id)
    return { ok: true, message: 'Đã gửi AI đọc lại. Trang sẽ tự cập nhật.' }
  } catch (error) {
    return failure(error)
  }
}

/**
 * "Kiểm tra kết nối" (people with ai_import.approve): free call that checks
 * the key, the model name and the account. Success closes the "cầu dao".
 */
export async function checkConnectionAction(): Promise<AiImportActionResult> {
  try {
    const actor = await resolveActor()
    const canApprove = hasPermission(actor, 'ai_import.approve')
    if (!canApprove) return { ok: false, message: 'Chỉ người duyệt mới kiểm tra kết nối.' }
    const result = await checkClaudeConnection()
    if (!result.ok) {
      return { ok: false, message: `Vẫn lỗi: ${result.error.message} ${aiErrorHint(result.error, true)}` }
    }
    await recordAuditLog({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      websiteId: cmsWebsiteId(),
      action: 'ai_import.connection_ok',
      entityType: 'ai_import_job',
      entityId: null,
      requestId: newRequestId(),
      source: 'admin-ui',
      reason: `Mô hình ${result.model}`,
    })
    refresh()
    return { ok: true, message: `Kết nối tốt (mô hình ${result.model}). Đã mở lại việc tải file; các việc bị dừng do cấu hình có thể bấm "Chạy lại".` }
  } catch (error) {
    return failure(error)
  }
}

export type ReviewInput = {
  markupMode: 'none' | 'fixed' | 'da_nang'
  markupAmount: number
  hiddenNames: string
  acknowledged: string[]
  /** Corrected extraction JSON; empty = keep the current one. */
  extractionJson?: string
}

function toMarkup(mode: ReviewInput['markupMode'], amount: number): MarkupRule {
  if (mode === 'fixed' && amount > 0) return { mode: 'fixed', amount: Math.round(amount) }
  if (mode === 'da_nang') return DA_NANG_MARKUP
  return { mode: 'none' }
}

/** "Tính lại": saves the reviewer's settings / corrections and re-runs the code checks (no AI call). */
export async function saveReviewAction(id: string, input: ReviewInput): Promise<AiImportActionResult> {
  try {
    if (!UUID.test(id)) return { ok: false, message: 'Mã việc không hợp lệ.' }
    const actor = await resolveActor()
    if (!hasPermission(actor, 'ai_import.approve')) return { ok: false, message: 'Chỉ người duyệt mới sửa được bản nháp.' }
    const client = await session()
    const job = await getJob(client, id)
    if (!job || !job.extraction) return { ok: false, message: 'Chưa có bản nháp để sửa.' }
    if (job.status !== 'ready') return { ok: false, message: 'Việc này không còn chờ duyệt.' }

    let reviewed = job.reviewedExtraction
    if (input.extractionJson && input.extractionJson.trim()) {
      let data: unknown
      try {
        data = JSON.parse(input.extractionJson)
      } catch (error) {
        return { ok: false, message: `JSON chưa đúng: ${error instanceof Error ? error.message : ''}` }
      }
      const parsed = aiExtractionSchema.safeParse(data)
      if (!parsed.success) {
        const issue = parsed.error.issues[0]
        return { ok: false, message: `Bản sửa chưa đúng khuôn ở "${issue?.path.join('.')}": ${issue?.message}` }
      }
      reviewed = parsed.data
    }
    const options: JobOptions = {
      ...job.options,
      markup: toMarkup(input.markupMode, Number(input.markupAmount) || 0),
      hiddenNames: input.hiddenNames.split(/[\n,;]/).map((s) => s.trim()).filter(Boolean).slice(0, 30),
      acknowledged: input.acknowledged.slice(0, 500),
    }
    const checks = runChecks(reviewed ?? job.extraction, job.sourceTexts, await existingTourRefs(cmsWebsiteId()), options, { id, fileNames: job.sourceFiles.map((f) => f.name) })
    // Ticks stay only for flags that still exist after the re-check.
    const stillThere = new Set(checks.flags.map(flagKey))
    options.acknowledged = options.acknowledged.filter((k) => stillThere.has(k))
    const { error } = await client.from('ai_import_jobs').update({ options, reviewed_extraction: reviewed, checks }).eq('id', id)
    if (error) return failure(error)
    refresh(id)
    const c = countFlags(checks.flags)
    return { ok: true, message: `Đã tính lại: ${c.red} cờ đỏ, ${c.yellow} cờ vàng.` }
  } catch (error) {
    return failure(error)
  }
}

export async function rejectJobAction(id: string, note: string): Promise<AiImportActionResult> {
  try {
    if (!UUID.test(id)) return { ok: false, message: 'Mã việc không hợp lệ.' }
    const actor = await resolveActor()
    if (!hasPermission(actor, 'ai_import.approve')) return { ok: false, message: 'Chỉ người duyệt mới từ chối được.' }
    // Pipeline rule: a rejection always says why, so the uploader knows what to send again.
    const checked = checkReason(findAction(AI_IMPORT_PIPELINE, 'reject')!, note)
    if (!checked.ok) return { ok: false, message: checked.message }
    const { error } = await (await session()).from('ai_import_jobs').update({ status: 'rejected', review_note: checked.reason }).eq('id', id)
    if (error) return failure(error)
    await audit(actor, 'ai_import.rejected', id, checked.reason)
    refresh(id)
    return { ok: true, message: 'Đã từ chối. Không có tour nào được tạo.' }
  } catch (error) {
    return failure(error)
  }
}

/**
 * "Nhập thành tour nháp": checks are run again on the server (never trusted
 * from the page), every red and yellow flag must be ticked, then the tours
 * go through the normal tour ghép importer as DRAFTS. A tour that matches
 * a tour already shown on the website is never changed: a new draft is
 * created next to it instead.
 */
export async function importJobAction(id: string): Promise<AiImportActionResult> {
  try {
    if (!UUID.test(id)) return { ok: false, message: 'Mã việc không hợp lệ.' }
    const actor = await resolveActor()
    if (!hasPermission(actor, 'ai_import.approve')) return { ok: false, message: 'Chỉ người được giao quyền duyệt mới nhập được.' }
    if (!hasPermission(actor, 'group_tour.manage')) return { ok: false, message: 'Bạn cần thêm quyền quản lý tour ghép (group_tour.manage).' }
    const client = await session()
    const job = await getJob(client, id)
    if (!job || !job.extraction) return { ok: false, message: 'Chưa có bản nháp.' }
    if (job.status !== 'ready') return { ok: false, message: 'Việc này không còn chờ duyệt.' }

    const websiteId = cmsWebsiteId()
    const checks = runChecks(job.reviewedExtraction ?? job.extraction, job.sourceTexts, await existingTourRefs(websiteId), job.options, { id, fileNames: job.sourceFiles.map((f) => f.name) })
    const ticked = new Set(job.options.acknowledged)
    const open = checks.flags.filter((f) => f.level !== 'info' && !ticked.has(flagKey(f)))
    if (open.length) return { ok: false, message: `Còn ${open.length} cờ chưa đánh dấu "đã đối chiếu". Hãy xem lại rồi bấm "Lưu & tính lại".` }
    if (checks.tours.length === 0) return { ok: false, message: 'Không có tour nào hợp lệ để nhập.' }

    const stamp = vietnamToday().replace(/-/g, '')
    const ackedReds = checks.flags.filter((f) => f.level === 'red')
    const tours = checks.tours.map((tour, index) => {
      const match = checks.matches.find((m) => m.index === index)?.existing
      const reds = ackedReds.filter((f) => f.tour === index).map((f) => `- ${f.field}: ${f.message}`)
      const internalNote = [tour.internalNote, reds.length ? `Cờ đỏ người duyệt đã đối chiếu và cho qua:\n${reds.join('\n')}` : ''].filter(Boolean).join('\n').slice(0, 4000)
      if (match && match.status !== 'DRAFT') {
        // Never touch a tour that is on the website: new draft beside it.
        return {
          ...tour,
          code: undefined,
          slug: `${tour.slug ?? slugify(tour.name, 70)}-ban-moi-${stamp}`,
          internalNote: `${internalNote}\nBản cập nhật cho tour "${match.name}" (${match.slug}). So sánh rồi chép sang tour cũ hoặc thay thế.`.slice(0, 4000),
        }
      }
      return { ...tour, internalNote }
    })

    const service = new GroupTourService(new GroupTourRepository(client as never), client as never, recordAuditLog)
    const summary = await service.importTours(actor, websiteId, { format: GROUP_TOUR_IMPORT_FORMAT, tours }, newRequestId())
    const ids = [...summary.created, ...summary.updated].map((t) => t.id)
    if (ids.length === 0) return { ok: false, message: `Không nhập được: ${summary.skipped.map((s) => `${s.name}: ${s.reason}`).join('; ')}` }
    const { error } = await client.from('ai_import_jobs').update({ status: 'imported', imported_tour_ids: ids, checks }).eq('id', id)
    if (error) return failure(error)
    await audit(actor, 'ai_import.imported', id, `${ids.length} tour nháp`)
    refresh(id)
    revalidatePath('/admin/tour-ghep')
    const skipped = summary.skipped.length ? ` Bỏ qua ${summary.skipped.length}: ${summary.skipped.map((s) => s.reason).join('; ')}` : ''
    return { ok: true, message: `Đã tạo/cập nhật ${ids.length} tour NHÁP. Mở từng tour, chọn 6–10 ảnh từ Thư viện ảnh và xem mục "Đủ thông tin chưa?" trước khi bấm Đăng.${skipped}`, tourIds: ids }
  } catch (error) {
    return failure(error)
  }
}
