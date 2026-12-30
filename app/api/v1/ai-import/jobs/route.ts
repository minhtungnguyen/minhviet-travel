import type { NextRequest } from 'next/server'
import { withRoute } from '@/shared/http/handle-route'
import { ok } from '@/shared/http/response'
import { readUploadForm } from '@/shared/http/form-data'
import { AppError } from '@/shared/errors/app-error'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { AI_IMPORT_MAX_FILES } from '@/lib/ai-import/limits'
import { assertAiImportOpen, checkImportFiles, createImportJob } from '@/lib/ai-import/create-job'
import { findDuplicateFiles } from '@/lib/ai-import/jobs'
import { DA_NANG_MARKUP } from '@/lib/ai-import/group-tours/checks'
import { checkWebsiteUrl } from '@/lib/ai-import/hotels/url-guard'
import { jobOptionsSchema, toProductType } from '@/lib/ai-import/job-model'

// Files are read and Claude is called after the response (next/server `after`).
export const runtime = 'nodejs'
export const maxDuration = 600

/**
 * POST multipart/form-data: productType (group_tour | custom_tour | student_tour | hotel), files (1–5; a hotel may
 * send only websiteUrl), websiteUrl (hotels), marketHint, staffNote, hiddenNames,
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
  await assertAiImportOpen(actor)
  const canApprove = hasPermission(actor, 'ai_import.approve')

  const form = await readUploadForm(req)
  const productType = toProductType(form.get('productType'))
  // Owner Q1 15/12/2026: hotels may add the hotel's official page (fetched later by the server, after a safety check).
  let websiteUrl: string | undefined
  if (productType === 'hotel' && String(form.get('websiteUrl') ?? '').trim()) {
    const checked = checkWebsiteUrl(String(form.get('websiteUrl')))
    if (!checked.ok) throw AppError.validation(`Link trang web: ${checked.reason}`)
    websiteUrl = checked.url.toString().slice(0, 500)
  }
  const files = form.getAll('files').filter((f): f is File => typeof f === 'object' && f !== null && 'arrayBuffer' in f && (f as File).size > 0)
  if (files.length === 0 && !websiteUrl) throw AppError.validation(productType === 'hotel' ? 'Chọn ít nhất một file hoặc dán link trang web chính thức của khách sạn.' : 'Chọn ít nhất một file.')
  if (files.length > AI_IMPORT_MAX_FILES) throw AppError.validation(`Tối đa ${AI_IMPORT_MAX_FILES} file mỗi lần (cùng một tour, một chương trình hoặc một khách sạn).`)
  const checked = checkImportFiles(await Promise.all(files.map(async (file) => ({ name: file.name, mime: file.type, data: Buffer.from(await file.arrayBuffer()) }))))
  const duplicates = await findDuplicateFiles(cmsWebsiteId(), checked)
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
    markup: productType !== 'group_tour' ? { mode: 'none' } : markupMode === 'fixed' && markupAmount > 0 ? { mode: 'fixed', amount: markupAmount } : markupMode === 'da_nang' ? DA_NANG_MARKUP : { mode: 'none' },
    websiteUrl,
  })
  if (!parsedOptions.success) throw AppError.validation('Thông tin kèm theo chưa hợp lệ.')

  const jobId = await createImportJob(actor, requestId, { productType, files: checked, options: parsedOptions.data, repeated: duplicates.length > 0 })
  return ok({ id: jobId }, requestId)
})
