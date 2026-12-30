'use server'

import { after } from 'next/server'
import { revalidatePath } from 'next/cache'
import { expirePublicData } from '@/shared/cache/public-data'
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
import { DA_NANG_MARKUP, countFlags, dropPastDepartures, isTickable, type MarkupRule } from '@/lib/ai-import/group-tours/checks'
import { breakerState, budgetState, existingTourRefs, getJob, pickupCatalogueRef, processJob, runChecks } from '@/lib/ai-import/jobs'
import { checkClaudeConnection } from '@/lib/ai-import/claude'
import { aiErrorHint, aiErrorLabel, canRetryAfter } from '@/lib/ai-import/errors'
import { flagKey, vietnamToday, type AiImportJob, type JobOptions } from '@/lib/ai-import/job-model'
import { listItems, logEvent } from '@/lib/ai-import/items'
import type { AiImportItem } from '@/lib/ai-import/item-model'
import { importTourSchema, type ImportTour } from '@/lib/group-tours/import-format'
import { tourGate, WRITE_MODE_LABEL } from '@/lib/ai-import/group-tours/decide'
import { verifyImportedTour, type VerifyResult } from '@/lib/ai-import/group-tours/verify'
import { importPickups, type PickupImportResult } from '@/lib/ai-import/group-tours/pickup-import'
import { linkImportedTour } from '@/lib/supplier-sheets/link-import'
import { PickupRepository } from '@/lib/group-tour-pickups/repository'
import { PickupService } from '@/lib/group-tour-pickups/service'
import { buildVerifyMismatchTelegram } from '@/lib/ai-import/ops-alert'
import { getOpsTelegramConfig, sendTelegramMessage } from '@/lib/telegram'
import { aiStoppedReason } from '@/lib/ai-hub/switches'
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
    const stopped = await aiStoppedReason('ai-import')
    if (stopped) return { ok: false, message: stopped }
    const [breaker, budget] = await Promise.all([breakerState(), budgetState()])
    if (!canRetryAfter({ breakerOpen: breaker.open, budgetExhausted: budget.exhausted })) {
      const reason = breaker.open && breaker.error ? aiErrorHint(breaker.error, canApprove) : 'Đã dùng hết hạn mức AI tháng này.'
      return { ok: false, message: `Chưa chạy lại được. ${reason}` }
    }
    const client = await session()
    const job = await getJob(client, id)
    if (!job) return { ok: false, message: 'Không tìm thấy việc nhập.' }
    if ((await listItems(client, id)).items.length > 0) {
      return { ok: false, message: 'Việc này đã có tour được nhập hoặc từ chối, không cho AI đọc lại (thứ tự tour sẽ đổi). Hãy tải file lên thành việc mới.' }
    }
    if ((job.status === 'ready' || job.status === 'rejected') && job.costUsd > 0 && !options.confirmCost) {
      return {
        ok: false,
        needsConfirm: true,
        message: `Đọc lại sẽ gọi AI thêm một lần, tốn khoảng ${perReadingUsd(job.costUsd, job.attempts).toFixed(3)} USD. Bản nháp hiện tại và mọi chỗ đã sửa sẽ bị thay bằng kết quả mới.`,
      }
    }
    const { error } = await client.from('ai_import_jobs').update({ status: 'queued' }).eq('id', id)
    if (error) return failure(error)
    await logEvent(client, { jobId: id, step: 'rerun', detail: job.errorInfo ? { error: `${job.errorInfo.category}/${job.errorInfo.code}` } : {} })
    await audit(actor, 'ai_import.rerun', id, job.errorInfo ? `sau ${aiErrorLabel(job.errorInfo)} (${job.errorInfo.code})` : undefined)
    after(() => processJob(id))
    refresh(id)
    return { ok: true, message: 'Đã gửi AI đọc lại. Trang sẽ tự cập nhật.' }
  } catch (error) {
    return failure(error)
  }
}

/**
 * "Kiểm tra kết nối" (people with ai_import.approve): near-free call that checks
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
    const checks = runChecks(reviewed ?? job.extraction, job.sourceTexts, await existingTourRefs(cmsWebsiteId()), options, { id, fileNames: job.sourceFiles.map((f) => f.name), pickupCatalogue: await pickupCatalogueRef(cmsWebsiteId()) })
    // Ticks stay only for flags that still exist after the re-check.
    const stillThere = new Set(checks.flags.map(flagKey))
    options.acknowledged = options.acknowledged.filter((k) => stillThere.has(k))
    const { error } = await client.from('ai_import_jobs').update({ options, reviewed_extraction: reviewed, checks }).eq('id', id)
    if (error) return failure(error)
    const c = countFlags(checks.flags)
    await logEvent(client, { jobId: id, step: 'review', outcome: c.red ? 'warning' : 'ok', detail: { tours: checks.rawTours.length, red: c.red, yellow: c.yellow } })
    refresh(id)
    // Owner 14/12/2026: "10 cờ vàng" after ticking all of them read as "nothing changed". Say how many are still open.
    const ticked = new Set(options.acknowledged)
    const open = checks.flags.filter((f) => isTickable(f) && !ticked.has(flagKey(f))).length
    const leftWord = open > 0 ? `còn ${open} cờ chưa đánh dấu` : c.red > 0 ? 'cờ vàng đã đối chiếu hết, còn cờ đỏ phải sửa' : 'đã đối chiếu hết, có thể bấm nhập ở khung “Quyết định tour”'
    return { ok: true, message: `Đã lưu và tính lại: ${c.red} cờ đỏ, ${c.yellow} cờ vàng (${leftWord}).` }
  } catch (error) {
    return failure(error)
  }
}

/**
 * "Từ chối cả việc": with R2 every tour still undecided is rejected with the
 * same reason (tours already imported stay), then the job closes. Before
 * migration 0051 the whole job is rejected as one block.
 */
export async function rejectJobAction(id: string, note: string): Promise<AiImportActionResult> {
  try {
    if (!UUID.test(id)) return { ok: false, message: 'Mã việc không hợp lệ.' }
    const actor = await resolveActor()
    if (!hasPermission(actor, 'ai_import.approve')) return { ok: false, message: 'Chỉ người duyệt mới từ chối được.' }
    // Pipeline rule: a rejection always says why, so the uploader knows what to send again.
    const checked = checkReason(findAction(AI_IMPORT_PIPELINE, 'reject')!, note)
    if (!checked.ok) return { ok: false, message: checked.message }
    const client = await session()
    const job = await getJob(client, id)
    if (!job) return { ok: false, message: 'Không tìm thấy việc nhập.' }
    const { ready, items } = await listItems(client, id)
    const tourCount = job.checks?.rawTours.length ?? 0
    if (ready && job.status === 'ready' && tourCount > 0) {
      if (items.some((i) => i.status === 'importing')) return { ok: false, message: 'Có tour đang được nhập. Chờ xong rồi thử lại.' }
      const open = Array.from({ length: tourCount }, (_, index) => index).filter((index) => {
        const item = items.find((i) => i.index === index)
        return !item || item.status === 'failed'
      })
      for (const index of open) {
        const item = items.find((i) => i.index === index)
        const name = String(job.checks?.rawTours[index]?.name ?? '').slice(0, 300)
        const { error } = item
          ? await client.from('ai_import_items').update({ status: 'rejected', note: checked.reason }).eq('id', item.id).eq('status', 'failed')
          : await client.from('ai_import_items').insert({ job_id: id, website_id: cmsWebsiteId(), item_index: index, status: 'rejected', note: checked.reason, tour_name: name })
        if (error) return failure(error)
      }
      await logEvent(client, { jobId: id, step: 'reject', detail: { tours: open.length, reason: checked.reason } })
      await audit(actor, 'ai_import.rejected', id, checked.reason)
      await closeJobIfDone(client, job, tourCount)
      refresh(id)
      const kept = items.filter((i) => i.status === 'imported').length
      return { ok: true, message: kept ? `Đã từ chối ${open.length} tour còn lại. ${kept} tour đã nhập vẫn giữ nguyên.` : 'Đã từ chối. Không có tour nào được tạo.' }
    }
    const { error } = await client.from('ai_import_jobs').update({ status: 'rejected', review_note: checked.reason }).eq('id', id)
    if (error) return failure(error)
    if (ready) await logEvent(client, { jobId: id, step: 'reject', detail: { reason: checked.reason } })
    await audit(actor, 'ai_import.rejected', id, checked.reason)
    refresh(id)
    return { ok: true, message: 'Đã từ chối. Không có tour nào được tạo.' }
  } catch (error) {
    return failure(error)
  }
}


// ---------------------------------------------------------------------------
// AI Import R2 (owner 14/12/2026): decide tour by tour.

const R2_NOT_READY = 'Cần chạy SQL 0051 (bảng quyết định từng tour) trên máy chủ trước khi nhập. Báo người quản trị.'
const vnStamp = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 16).replace('T', ' ')

type TourContext = {
  client: SupabaseClient
  job: AiImportJob
  items: AiImportItem[]
  checks: ReturnType<typeof runChecks>
}

/** The job, its tour decisions and fresh code checks (never the page's copy). */
async function tourContext(id: string): Promise<{ ok: true; ctx: TourContext } | { ok: false; message: string }> {
  const client = await session()
  const job = await getJob(client, id)
  if (!job || !job.extraction) return { ok: false, message: 'Chưa có bản nháp.' }
  if (job.status !== 'ready') return { ok: false, message: 'Việc này không còn chờ duyệt.' }
  const { ready, items } = await listItems(client, id)
  if (!ready) return { ok: false, message: R2_NOT_READY }
  const checks = runChecks(job.reviewedExtraction ?? job.extraction, job.sourceTexts, await existingTourRefs(cmsWebsiteId()), job.options, { id, fileNames: job.sourceFiles.map((f) => f.name), pickupCatalogue: await pickupCatalogueRef(cmsWebsiteId()) })
  return { ok: true, ctx: { client, job, items, checks } }
}

/** When every tour has a final decision, the job closes (imported if at least one tour went in). */
async function closeJobIfDone(client: SupabaseClient, job: AiImportJob, tourCount: number) {
  const { items } = await listItems(client, job.id)
  if (items.some((i) => i.status === 'importing' || i.status === 'failed')) return
  if (items.filter((i) => i.status === 'imported' || i.status === 'rejected').length < tourCount) return
  const imported = items.filter((i) => i.status === 'imported' && i.targetTourId).map((i) => i.targetTourId as string)
  const { error } = imported.length
    ? await client.from('ai_import_jobs').update({ status: 'imported', imported_tour_ids: imported }).eq('id', job.id)
    : await client.from('ai_import_jobs').update({ status: 'rejected', review_note: 'Từ chối từng tour' }).eq('id', job.id)
  if (!error) await logEvent(client, { jobId: job.id, step: 'close', detail: { tours: imported.length } })
}

/** Same internal note and "draft beside a live tour" rule as before R2. */
function tourForImport(tour: ImportTour, ctx: TourContext, index: number, extraNote: string) {
  const match = ctx.checks.matches.find((m) => m.index === index)?.existing
  const reds = ctx.checks.flags.filter((f) => f.level === 'red' && f.tour === index).map((f) => `- ${f.field}: ${f.message}`)
  const internalNote = [tour.internalNote, reds.length ? `Cờ đỏ người duyệt đã đối chiếu và cho qua:\n${reds.join('\n')}` : '', extraNote].filter(Boolean).join('\n').slice(0, 4000)
  if (match && match.status !== 'DRAFT') {
    const stamp = vietnamToday().replace(/-/g, '')
    return {
      ...tour,
      code: undefined,
      slug: `${tour.slug ?? slugify(tour.name, 70)}-ban-moi-${stamp}`,
      internalNote: `${internalNote}\nBản cập nhật cho tour "${match.name}" (${match.slug}). So sánh rồi chép sang tour cũ hoặc thay thế.`.slice(0, 4000),
    }
  }
  return { ...tour, internalNote }
}

/** Best effort: Telegram never changes the outcome. */
async function alertMismatch(input: Parameters<typeof buildVerifyMismatchTelegram>[0]) {
  const telegram = getOpsTelegramConfig()
  if (!telegram) return
  await sendTelegramMessage(telegram, buildVerifyMismatchTelegram(input, process.env.APP_URL || 'https://minhviettravel.com')).catch((e) =>
    console.error('[ai-import] verify telegram failed', { message: e instanceof Error ? e.message : 'unknown' }),
  )
}

/**
 * "Nhập thành tour nháp" (mode draft) or "Nhập và đăng" / "Chấp nhận thiếu,
 * nhập và đăng" (mode publish) for ONE tour.
 *   1. permissions + self-approve rule, then the gate (lib/ai-import/group-tours/decide);
 *   2. lock: one ai_import_items row per tour (a second click fails on the unique key);
 *   3. write through the normal tour ghép importer (always a draft first);
 *   4. publish when asked; 5. read the tour back and compare ("Kiểm tra sau nhập"),
 *      Telegram to Nhóm Vận hành when something differs; 6. close the job when all tours are decided.
 */
export async function importTourAction(id: string, index: number, mode: 'draft' | 'publish'): Promise<AiImportActionResult> {
  try {
    if (!UUID.test(id) || !Number.isInteger(index) || index < 0 || index >= 200) return { ok: false, message: 'Tour không hợp lệ.' }
    const actor = await resolveActor()
    if (!hasPermission(actor, 'ai_import.approve')) return { ok: false, message: 'Chỉ người được giao quyền duyệt mới nhập được.' }
    if (!hasPermission(actor, 'group_tour.manage')) return { ok: false, message: 'Bạn cần thêm quyền quản lý tour ghép (group_tour.manage).' }
    if (mode === 'publish' && !(hasPermission(actor, 'ai_import.accept_incomplete') && hasPermission(actor, 'group_tour.publish'))) {
      return { ok: false, message: 'Chỉ người được giao quyền "Chấp nhận thiếu, nhập và đăng" (và quyền đăng tour) mới đăng ngay.' }
    }
    const loaded = await tourContext(id)
    if (!loaded.ok) return loaded
    const ctx = loaded.ctx
    const { client, job } = ctx
    if (job.createdBy === actor.userId && !hasPermission(actor, 'ai_import.self_approve')) {
      return { ok: false, message: 'Bạn đã tải file này lên nên không tự nhập được. Nhờ người duyệt khác.' }
    }
    let previous = ctx.items.find((i) => i.index === index)
    // A lock left behind by a crash or timeout (older than 10 minutes) is released first.
    if (previous?.status === 'importing' && Date.parse(previous.updatedAt) < Date.now() - 10 * 60_000) {
      const { data } = await client.from('ai_import_items').update({ status: 'failed', error: 'Lần nhập trước bị ngắt giữa chừng' }).eq('id', previous.id).eq('status', 'importing').select('id').maybeSingle()
      if (data) previous = { ...previous, status: 'failed' }
    }
    if (previous && (previous.status === 'importing' || previous.status === 'imported')) return { ok: false, message: 'Tour này đã được nhập hoặc đang có người nhập.' }

    const raw = ctx.checks.rawTours[index]
    if (!raw) return { ok: false, message: 'Không có tour này trong bản nháp.' }
    const parsed = importTourSchema.safeParse(raw)
    const tour = parsed.success ? parsed.data : null
    const match = ctx.checks.matches.find((m) => m.index === index)?.existing ?? null
    const gate = tourGate({ index, flags: ctx.checks.flags, acknowledged: job.options.acknowledged, tour, match, today: vietnamToday() })
    const verdict = mode === 'publish' ? gate.publish : gate.draft
    if (!verdict.ok || !tour) return { ok: false, message: verdict.ok ? 'Tour chưa đúng khuôn.' : verdict.reason }
    const acceptedIncomplete = mode === 'publish' && gate.missing.length > 0

    // Lock this tour.
    const decision = {
      status: 'importing',
      tour_name: tour.name.slice(0, 300),
      write_mode: gate.writeMode,
      publish_requested: mode === 'publish',
      accepted_incomplete: acceptedIncomplete,
      missing_items: acceptedIncomplete ? gate.missing : [],
      note: null,
    }
    let itemId: string
    if (previous) {
      const { data, error } = await client.from('ai_import_items').update(decision).eq('id', previous.id).eq('status', previous.status).select('id').maybeSingle()
      if (error) return failure(error)
      if (!data) return { ok: false, message: 'Tour này vừa được người khác xử lý. Tải lại trang.' }
      itemId = (data as { id: string }).id
    } else {
      const { data, error } = await client.from('ai_import_items').insert({ job_id: id, website_id: cmsWebsiteId(), item_index: index, ...decision }).select('id').single()
      if (error) return error.code === '23505' ? { ok: false, message: 'Tour này vừa được người khác bấm nhập. Tải lại trang.' } : failure(error)
      itemId = (data as { id: string }).id
    }
    if (acceptedIncomplete) {
      await logEvent(client, { jobId: id, itemIndex: index, step: 'accept_incomplete', outcome: 'warning', detail: { missing: gate.missing.length } })
      await audit(actor, 'ai_import.accept_incomplete', id, `Tour ${index + 1} "${tour.name}": ${gate.missing.join('; ')}`.slice(0, 500))
    }

    let finished = false
    try {
      const acceptNote = acceptedIncomplete ? `Chấp nhận thiếu khi đăng (vai trò ${actor.roles.join(', ')}, ${vnStamp()}): ${gate.missing.join('; ')}` : ''
      const sheetSource = job.options.source
      const toWrite = { ...tourForImport(tour, ctx, index, acceptNote), ...(sheetSource ? { supplierId: sheetSource.supplierId } : {}) }
      const service = new GroupTourService(new GroupTourRepository(client as never), client as never, recordAuditLog)
      const summary = await service.importTours(actor, cmsWebsiteId(), { format: GROUP_TOUR_IMPORT_FORMAT, tours: [toWrite] }, newRequestId())
      const tourId = [...summary.created, ...summary.updated][0]?.id
      if (!tourId) {
        const reason = summary.skipped.map((s) => s.reason).join('; ').slice(0, 1500) || 'Không rõ lý do'
        const { error: failError } = await client.from('ai_import_items').update({ status: 'failed', error: reason }).eq('id', itemId)
        if (!failError) finished = true
        await logEvent(client, { jobId: id, itemIndex: index, step: 'import', outcome: 'failed', detail: { error: reason } })
        refresh(id)
        return { ok: false, message: `Không nhập được: ${reason}. Sửa rồi bấm "Thử lại".` }
      }
      const { error: doneError } = await client.from('ai_import_items').update({ status: 'imported', target_tour_id: tourId }).eq('id', itemId)
      if (doneError) throw new Error(`Đã tạo tour ${tourId} nhưng không ghi được kết quả: ${doneError.message}`)
      finished = true
      await logEvent(client, { jobId: id, itemIndex: index, step: 'import', detail: { mode: WRITE_MODE_LABEL[gate.writeMode] } })
      await audit(actor, 'ai_import.tour_imported', id, `Tour ${index + 1} "${tour.name}" → ${tourId} (${WRITE_MODE_LABEL[gate.writeMode]})`.slice(0, 500))

      // Điểm đón: before publishing, so the tour never goes live without its surcharges.
      let pickups: PickupImportResult | null = null
      let pickupError = ''
      const source = (job.reviewedExtraction ?? job.extraction)?.tours[index]
      if (source?.pickups?.length) {
        try {
          const repository = new PickupRepository(client)
          const pickupService = new PickupService(repository, new GroupTourRepository(client as never), client as never, recordAuditLog)
          pickups = await importPickups({ service: pickupService, repository }, actor, cmsWebsiteId(), tourId, dropPastDepartures(source, vietnamToday()).tour, newRequestId())
        } catch (error) {
          pickupError = error instanceof Error ? error.message : 'lỗi không rõ'
          await logEvent(client, { jobId: id, itemIndex: index, step: 'import', outcome: 'warning', detail: { error: `Điểm đón: ${pickupError}`.slice(0, 300) } })
        }
      }

      const linkNote = sheetSource ? await linkImportedTour(client, actor, cmsWebsiteId(), { id: tourId, dates: tour.departures.map((d) => d.departureDate), alone: ctx.checks.rawTours.length === 1 }, sheetSource, newRequestId()) : ''

      // Publish (top role only; the DB trigger group_tours_guard_publish checks again).
      let published = false
      let publishError = ''
      if (mode === 'publish' && (pickupError || pickups?.status === 'not_ready')) {
        publishError = 'điểm đón chưa lưu được nên chưa đăng, tránh hiện thiếu phụ thu'
      } else if (mode === 'publish') {
        try {
          const saved = await new GroupTourRepository(client as never).findById(tourId)
          if (!saved) throw new Error('Không đọc lại được tour vừa nhập')
          await service.save(actor, tourId, { ...saved, status: 'PUBLISHED' }, newRequestId())
          published = true
          const { error: flagError } = await client.from('ai_import_items').update({ published: true }).eq('id', itemId)
          if (flagError) console.error('[ai-import] published flag not saved', { code: flagError.code })
          await logEvent(client, { jobId: id, itemIndex: index, step: 'publish', detail: {} })
        } catch (error) {
          publishError = error instanceof Error ? error.message : 'Không đăng được'
          await logEvent(client, { jobId: id, itemIndex: index, step: 'publish', outcome: 'failed', detail: { error: publishError.slice(0, 300) } })
        }
      }

      // Kiểm tra sau nhập.
      let verification: VerifyResult | null = null
      try {
        const saved = await new GroupTourRepository(client as never).findById(tourId)
        const pickupCheck = pickupError ? { expected: source?.pickups?.length ?? 0, saved: 0 } : pickups?.status === 'saved' ? pickups : null
        verification = saved ? verifyImportedTour(tour, saved, pickupCheck) : { ok: false, checked: 1, mismatches: [{ field: 'Tour', expected: 'có', got: 'không đọc lại được' }] }
        const { error: verifyError } = await client.from('ai_import_items').update({ verify_status: verification.ok ? 'ok' : 'mismatch', verification }).eq('id', itemId)
        if (verifyError) console.error('[ai-import] verification not saved', { code: verifyError.code })
        await logEvent(client, { jobId: id, itemIndex: index, step: 'verify', outcome: verification.ok ? 'ok' : 'warning', detail: { mismatches: verification.mismatches.length } })
        if (!verification.ok) await alertMismatch({ jobId: id, tourId, tourName: tour.name, published, mismatches: verification.mismatches })
      } catch (error) {
        await logEvent(client, { jobId: id, itemIndex: index, step: 'verify', outcome: 'failed', detail: { error: error instanceof Error ? error.message.slice(0, 300) : 'lỗi' } })
      }

      await closeJobIfDone(client, job, ctx.checks.rawTours.length)
      refresh(id)
      revalidatePath('/admin/tour-ghep')
      // A published tour is a new public URL: refresh its listing pages and the sitemap now, not in an hour.
      if (published) {
        expirePublicData('group-tours')
        revalidatePath('/', 'page')
        revalidatePath('/tour-ghep-quoc-te', 'layout')
        revalidatePath('/tour-ghep-trong-nuoc', 'layout')
        revalidatePath('/sitemap.xml')
      }
      const parts = [
        published ? `Đã nhập và ĐĂNG tour "${tour.name}".` : `Đã nhập tour "${tour.name}" thành NHÁP (${WRITE_MODE_LABEL[gate.writeMode]}).`,
        pickupError ? `Chưa lưu được điểm đón: ${pickupError}. Mở tour, nhập ở khung "Điểm đón khách".` : (pickups?.message ?? ''),
        linkNote,
        publishError ? `Chưa đăng được: ${publishError}. Tour vẫn ở dạng nháp.` : '',
        acceptedIncomplete ? `Đã ghi lại ${gate.missing.length} mục còn thiếu và người chấp nhận.` : '',
        verification && !verification.ok ? `Kiểm tra sau nhập thấy ${verification.mismatches.length} chỗ lệch (đã báo nhóm Vận hành): xem ngay ở thẻ tour.` : '',
        published ? '' : 'Mở tour, chọn 6–10 ảnh và xem "Đủ thông tin chưa?" trước khi đăng.',
      ]
      return { ok: true, message: parts.filter(Boolean).join(' '), tourIds: [tourId] }
    } finally {
      // Never leave the lock behind: an exit that recorded no result marks the tour "Nhập lỗi" (can be retried).
      if (!finished) {
        await client.from('ai_import_items').update({ status: 'failed', error: 'Nhập bị dừng giữa chừng, bấm nhập lại' }).eq('id', itemId).eq('status', 'importing')
        refresh(id)
      }
    }
  } catch (error) {
    return failure(error)
  }
}

/** "Từ chối tour này": always with a reason (shown to the uploader). */
export async function rejectTourAction(id: string, index: number, note: string): Promise<AiImportActionResult> {
  try {
    if (!UUID.test(id) || !Number.isInteger(index) || index < 0 || index >= 200) return { ok: false, message: 'Tour không hợp lệ.' }
    const actor = await resolveActor()
    if (!hasPermission(actor, 'ai_import.approve')) return { ok: false, message: 'Chỉ người duyệt mới từ chối được.' }
    const checked = checkReason(findAction(AI_IMPORT_PIPELINE, 'reject')!, note)
    if (!checked.ok) return { ok: false, message: checked.message }
    const loaded = await tourContext(id)
    if (!loaded.ok) return loaded
    const { client, job, items, checks } = loaded.ctx
    if (index >= checks.rawTours.length) return { ok: false, message: 'Không có tour này trong bản nháp.' }
    const previous = items.find((i) => i.index === index)
    if (previous && (previous.status === 'importing' || previous.status === 'imported')) return { ok: false, message: 'Tour này đã nhập hoặc đang nhập, không từ chối được nữa.' }
    const name = String(checks.rawTours[index]?.name ?? '').slice(0, 300)
    const { error } = previous
      ? await client.from('ai_import_items').update({ status: 'rejected', note: checked.reason }).eq('id', previous.id).eq('status', previous.status)
      : await client.from('ai_import_items').insert({ job_id: id, website_id: cmsWebsiteId(), item_index: index, status: 'rejected', note: checked.reason, tour_name: name })
    if (error) return error.code === '23505' ? { ok: false, message: 'Tour này vừa được người khác xử lý. Tải lại trang.' } : failure(error)
    await logEvent(client, { jobId: id, itemIndex: index, step: 'reject', detail: { reason: checked.reason } })
    await audit(actor, 'ai_import.tour_rejected', id, `Tour ${index + 1} "${name}": ${checked.reason}`.slice(0, 500))
    await closeJobIfDone(client, job, checks.rawTours.length)
    refresh(id)
    return { ok: true, message: `Đã từ chối tour ${index + 1}.` }
  } catch (error) {
    return failure(error)
  }
}
