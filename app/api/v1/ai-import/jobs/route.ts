import { createHash } from 'node:crypto'
import { after, type NextRequest } from 'next/server'
import { withRoute } from '@/shared/http/handle-route'
import { ok } from '@/shared/http/response'
import { AppError } from '@/shared/errors/app-error'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { safeStorageName } from '@/lib/ai-import/text'
import { AI_IMPORT_MAX_FILES, AI_IMPORT_MAX_FILE_MB, AI_IMPORT_MAX_TOTAL_MB, detectSourceKind } from '@/lib/ai-import/extract'
import { aiImportConfigured } from '@/lib/ai-import/claude'
import { breakerState, budgetState, failStaleJobs, findDuplicateFiles, processJob, storeSourceFile } from '@/lib/ai-import/jobs'
import { logEvent } from '@/lib/ai-import/items'
import { aiErrorHint } from '@/lib/ai-import/errors'
import { DA_NANG_MARKUP } from '@/lib/ai-import/group-tours/checks'
import { jobOptionsSchema, type SourceFileRef } from '@/lib/ai-import/job-model'

// Files are read and Claude is called after the response (next/server `after`).
export const runtime = 'nodejs'
export const maxDuration = 600

/**
 * POST multipart/form-data: files (1–5), marketHint, staffNote, hiddenNames,
 * markupMode (none | fixed | da_nang), markupAmount, confirmDuplicate ("1"
 * = an approver chose to read a file again that an earlier job already holds).
 * Creates the job and starts reading in the background; the Admin page polls the job.
 *
 * Refuses before storing anything (so nothing is charged) when the key is
 * missing, the monthly budget is spent, the "cầu dao" is open after a
 * configuration fault, or the same file is already in an earlier job.
 */
export const POST = withRoute(async (req: NextRequest, requestId) => {
  const actor = await resolveActor()
  if (!hasPermission(actor, 'ai_import.run')) throw AppError.forbidden('Bạn chưa được cấp quyền "Nhập bằng AI".')
  if (!aiImportConfigured()) throw AppError.conflict('Máy chủ chưa có khóa Claude API. Chủ dự án cần cài khóa theo hướng dẫn trước.')
  const budget = await budgetState()
  if (budget.exhausted) throw AppError.conflict(`Đã dùng hết hạn mức AI tháng này (${budget.spent.toFixed(2)}/${budget.budget} USD).`)
  const canApprove = hasPermission(actor, 'ai_import.approve')
  const breaker = await breakerState()
  if (breaker.open && breaker.error) throw AppError.conflict(aiErrorHint(breaker.error, canApprove), { breaker: true })
  await failStaleJobs().catch(() => undefined)

  const form = await req.formData()
  const files = form.getAll('files').filter((f): f is File => typeof f === 'object' && f !== null && 'arrayBuffer' in f && (f as File).size > 0)
  if (files.length === 0) throw AppError.validation('Chọn ít nhất một file.')
  if (files.length > AI_IMPORT_MAX_FILES) throw AppError.validation(`Tối đa ${AI_IMPORT_MAX_FILES} file mỗi lần (cùng một tour).`)
  let total = 0
  for (const file of files) {
    total += file.size
    if (!detectSourceKind(file.name, file.type)) throw AppError.validation(`Chưa đọc được loại file "${file.name}". Nhận .docx, .xlsx, .pdf, ảnh JPG/PNG/WebP, .txt. File .doc / .xls cũ: mở bằng Word / Excel rồi lưu lại thành .docx / .xlsx.`)
    if (file.size > AI_IMPORT_MAX_FILE_MB * 1024 * 1024) throw AppError.validation(`File "${file.name}" lớn hơn ${AI_IMPORT_MAX_FILE_MB}MB.`)
  }
  if (total > AI_IMPORT_MAX_TOTAL_MB * 1024 * 1024) throw AppError.validation(`Tổng dung lượng vượt ${AI_IMPORT_MAX_TOTAL_MB}MB.`)

  // Fingerprint on the server (never trust a hash sent by the browser).
  const buffers = await Promise.all(files.map(async (file) => Buffer.from(await file.arrayBuffer())))
  const hashes = buffers.map((data) => createHash('sha256').update(data).digest('hex'))
  const duplicates = await findDuplicateFiles(cmsWebsiteId(), files.map((file, i) => ({ name: file.name, sha256: hashes[i] })))
  if (duplicates.length > 0) {
    const confirmed = String(form.get('confirmDuplicate') ?? '') === '1'
    if (!confirmed || !canApprove) {
      const first = duplicates[0]
      throw AppError.conflict(
        `File "${first.fileName}" đã có trong một lần nhập trước. Mở lần nhập đó thay vì tải lại (tải lại sẽ tốn thêm chi phí AI và có thể tạo bản nháp trùng).`,
        { duplicates, canOverride: canApprove },
      )
    }
  }

  const markupMode = String(form.get('markupMode') ?? 'none')
  const markupAmount = Math.max(0, Math.round(Number(String(form.get('markupAmount') ?? '0').replace(/\D/g, '')) || 0))
  const parsedOptions = jobOptionsSchema.safeParse({
    marketHint: ['INTERNATIONAL', 'DOMESTIC'].includes(String(form.get('marketHint'))) ? String(form.get('marketHint')) : undefined,
    staffNote: String(form.get('staffNote') ?? '').trim().slice(0, 1000) || undefined,
    hiddenNames: String(form.get('hiddenNames') ?? '')
      .split(/[\n,;]/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 30),
    markup: markupMode === 'fixed' && markupAmount > 0 ? { mode: 'fixed', amount: markupAmount } : markupMode === 'da_nang' ? DA_NANG_MARKUP : { mode: 'none' },
  })
  if (!parsedOptions.success) throw AppError.validation('Thông tin kèm theo chưa hợp lệ.')

  const client = await getServerSupabaseClient()
  const { data: created, error } = await client
    .from('ai_import_jobs' as never)
    .insert({ website_id: cmsWebsiteId(), product_type: 'group_tour', options: parsedOptions.data } as never)
    .select('id')
    .single()
  if (error || !created) throw new AppError('INTERNAL_ERROR', `Không tạo được việc nhập: ${error?.message ?? ''}`)
  const jobId = (created as { id: string }).id

  const refs: SourceFileRef[] = []
  for (const [index, file] of files.entries()) {
    const data = buffers[index]
    const path = await storeSourceFile(jobId, index, { name: file.name, mime: file.type, data }, safeStorageName(file.name))
    refs.push({ name: file.name, size: file.size, mime: file.type || 'application/octet-stream', path, sha256: hashes[index] })
  }
  const { getAdminSupabaseClient } = await import('@/shared/supabase/admin-client')
  await getAdminSupabaseClient().from('ai_import_jobs' as never).update({ source_files: refs } as never).eq('id', jobId)

  await recordAuditLog({
    actorUserId: actor.userId,
    organizationId: actor.organizationId,
    websiteId: cmsWebsiteId(),
    action: 'ai_import.created',
    entityType: 'ai_import_job',
    entityId: jobId,
    requestId,
    source: 'admin-ui',
    reason: `${duplicates.length ? 'ĐỌC LẠI FILE TRÙNG (người duyệt xác nhận). ' : ''}${refs.map((r) => r.name).join(', ')}`.slice(0, 500),
  })

  await logEvent(client as never, { jobId, step: 'upload', detail: { files: refs.length, ...(duplicates.length ? { reason: 'File trùng, người duyệt xác nhận đọc lại' } : {}) } })

  after(() => processJob(jobId))
  return ok({ id: jobId }, requestId)
})
