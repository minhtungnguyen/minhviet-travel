import 'server-only'
import { createHash } from 'node:crypto'
import { after } from 'next/server'
import type { ActorContext } from '@/shared/auth/guards'
import { AppError } from '@/shared/errors/app-error'
import { hasPermission } from '@/shared/auth/session'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { safeStorageName } from '@/lib/ai-import/text'
import { unreadableReason } from '@/lib/ai-import/extract'
import { uploadSizeProblem } from '@/lib/ai-import/limits'
import { aiImportConfigured } from '@/lib/ai-import/claude'
import { aiStoppedReason } from '@/lib/ai-hub/switches'
import { breakerState, budgetState, failStaleJobs, processJob, storeSourceFile } from '@/lib/ai-import/jobs'
import { logEvent } from '@/lib/ai-import/items'
import { aiErrorHint } from '@/lib/ai-import/errors'
import { AI_PRODUCT_LABEL, type AiProductType, type JobOptions, type SourceFileRef } from '@/lib/ai-import/job-model'

/**
 * One way in for every file, uploaded on "Nhập bằng AI" or sent from a
 * supplier's table: the same permission, budget and "cầu dao" checks.
 */

/** Refuses before anything is stored or charged. */
export async function assertAiImportOpen(actor: ActorContext) {
  if (!hasPermission(actor, 'ai_import.run')) throw AppError.forbidden('Bạn chưa được cấp quyền "Nhập bằng AI".')
  if (!aiImportConfigured()) throw AppError.conflict('Máy chủ chưa có khóa Claude API. Chủ dự án cần cài khóa theo hướng dẫn trước.')
  const stopped = await aiStoppedReason('ai-import')
  if (stopped) throw AppError.conflict(stopped)
  const budget = await budgetState()
  if (budget.exhausted) throw AppError.conflict(`Đã dùng hết hạn mức AI tháng này (${budget.spent.toFixed(2)}/${budget.budget} USD).`)
  const breaker = await breakerState()
  if (breaker.open && breaker.error) throw AppError.conflict(aiErrorHint(breaker.error, hasPermission(actor, 'ai_import.approve')), { breaker: true })
  await failStaleJobs().catch(() => undefined)
}

export type ImportFile = { name: string; mime: string; data: Buffer; sha256: string }

/** Size, type and fingerprint, worked out on the server (never trust a hash sent by the browser). */
export function checkImportFiles(files: Omit<ImportFile, 'sha256'>[]): ImportFile[] {
  const problem = uploadSizeProblem(files.map((f) => ({ name: f.name, size: f.data.length }))) ?? files.map((f) => unreadableReason(f.name, f.data)).find(Boolean)
  if (problem) throw AppError.validation(problem)
  return files.map((f) => ({ ...f, sha256: createHash('sha256').update(f.data).digest('hex') }))
}

const NEEDS_SQL: Partial<Record<AiProductType, string>> = {
  hotel: 'Nhập khách sạn bằng AI chưa bật: cần chạy SQL 0055 trên máy chủ. Báo người quản trị.',
  custom_tour: 'Nhập chương trình Tour thiết kế riêng bằng AI chưa bật: cần chạy SQL 0079 trên máy chủ. Báo người quản trị.',
  student_tour: 'Nhập Tour học sinh bằng AI chưa bật: cần chạy SQL 0081 trên máy chủ. Báo người quản trị.',
}

/** Stores the files, writes the job and starts reading once the answer is out. `note` goes to the audit log. */
export async function createImportJob(actor: ActorContext, requestId: string, input: { productType: AiProductType; files: ImportFile[]; options: JobOptions; repeated?: boolean; note?: string }): Promise<string> {
  const { productType, files, options } = input
  const client = await getServerSupabaseClient()
  const { data: created, error } = await client
    .from('ai_import_jobs' as never)
    .insert({ website_id: cmsWebsiteId(), product_type: productType, options } as never)
    .select('id')
    .single()
  const sql = NEEDS_SQL[productType]
  if (error && sql && /product_type/.test(error.message)) throw AppError.conflict(sql)
  if (error || !created) throw new AppError('INTERNAL_ERROR', `Không tạo được việc nhập: ${error?.message ?? ''}`)
  const jobId = (created as { id: string }).id

  const refs: SourceFileRef[] = []
  for (const [index, { name, mime, data, sha256 }] of files.entries()) {
    const path = await storeSourceFile(jobId, index, { name, mime, data }, safeStorageName(name))
    refs.push({ name, size: data.length, mime: mime || 'application/octet-stream', path, sha256 })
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
    reason: `${productType === 'group_tour' ? '' : `${AI_PRODUCT_LABEL[productType]}: `}${input.repeated ? 'ĐỌC LẠI FILE TRÙNG (người duyệt xác nhận). ' : ''}${[input.note, ...refs.map((r) => r.name), options.websiteUrl].filter(Boolean).join(', ')}`.slice(0, 500),
  })
  await logEvent(client as never, { jobId, step: 'upload', detail: { files: refs.length, ...(input.repeated ? { reason: 'File trùng, người duyệt xác nhận đọc lại' } : {}) } })

  after(() => processJob(jobId))
  return jobId
}
