'use server'

import { revalidatePath } from 'next/cache'
import type { SupabaseClient } from '@supabase/supabase-js'
import { cmsWebsiteId } from '@/lib/cms/page-content'
import { AppError } from '@/shared/errors/app-error'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { newRequestId } from '@/shared/http/request-id'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { assertAiImportOpen, checkImportFiles, createImportJob } from '@/lib/ai-import/create-job'
import { prepareSource } from '@/lib/ai-import/extract'
import { existingTourRefs, findDuplicateFiles, findSimilarJob, getJob, pickupCatalogueRef, runChecks } from '@/lib/ai-import/jobs'
import { jobOptionsSchema, vietnamToday, type ImportSource } from '@/lib/ai-import/job-model'
import { lightenOfficeFile } from '@/lib/ai-import/strip-media'
import { downloadDriveFile } from '@/lib/google-sheets/drive-file'
import { driveFileOf } from '@/lib/google-sheets/drive-link'
import { listFileImports, sourceOf } from '@/lib/supplier-sheets/file-imports'
import { linkedProgram } from '@/lib/supplier-sheets/seats'
import { PriceSheetStore } from '@/lib/supplier-sheets/store'
import { SupplierRepository } from '@/lib/suppliers/repository'

export type SendFileTarget = { priceSheetId: string; programKey: string; programTab?: string; link: string }
export type SendFileResult = {
  ok: boolean
  message: string
  /** The job to open: the new one, or the earlier one the file was compared with. */
  jobId?: string
  /** Set when reading the file would cost money for something we may already have. */
  ask?: 'duplicate' | 'similar'
}

const day = (iso: string) => new Date(iso).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' })

/**
 * "Đưa vào AI Import" beside a programme file: the server fetches it from Drive
 * and starts the same reading as an upload. Files we already have, or that
 * nearly match one, are asked about before the AI is paid.
 */
export async function sendFileToAiImportAction(supplierId: string, target: SendFileTarget, confirmed?: 'duplicate' | 'similar'): Promise<SendFileResult> {
  try {
    const actor = await resolveActor()
    if (!hasPermission(actor, 'group_tour.cost.read')) throw AppError.forbidden('Bạn chưa được xem bảng của nhà cung cấp.')
    await assertAiImportOpen(actor)

    // The page only names the row: the link must stand in this supplier's own table.
    const client = (await getServerSupabaseClient()) as unknown as SupabaseClient
    const supplier = await new SupplierRepository(client as never).findById(supplierId)
    const sheet = supplier && (await new PriceSheetStore(client).list({ supplierId }))?.find((s) => s.id === target.priceSheetId)
    const program = sheet && linkedProgram(target, sheet.programs ?? [])
    if (!supplier || !program?.links.includes(target.link)) return { ok: false, message: 'File này không còn trong bảng. Tải lại trang rồi thử lại.' }
    const drive = driveFileOf(target.link)
    if (!drive) return { ok: false, message: 'Link này không phải một file trên Google Drive. Mở file, tải về rồi đưa vào trang Nhập bằng AI.' }

    const downloaded = await downloadDriveFile(drive)
    const light = await lightenOfficeFile(new File([new Uint8Array(downloaded.data)], downloaded.name, { type: downloaded.mime }))
    const [file] = checkImportFiles([light.removed ? { ...downloaded, data: Buffer.from(await light.file.arrayBuffer()) } : downloaded])
    const source = sourceOf(supplier, target.priceSheetId, program, target.link, vietnamToday())
    const canApprove = hasPermission(actor, 'ai_import.approve')
    const mine = new Map((await listFileImports(client, supplierId)).filter((i) => i.link === target.link).map((i) => [i.jobId, i.status]))

    const [same] = await findDuplicateFiles(supplier.websiteId, [file])
    if (same && !(confirmed === 'duplicate' && canApprove)) {
      if (!['rejected', undefined].includes(mine.get(same.jobId))) return { ok: true, message: 'File chưa thay đổi so với lần nhập trước, không cần đọc lại.', jobId: same.jobId }
      if (canApprove && same.status === 'ready' && (await adopt(client, same.jobId, source))) {
        revalidatePath(`/admin/nha-cung-cap/${supplierId}`)
        return { ok: true, message: `File này đã được đọc ngày ${day(same.createdAt)}. Đã nối bản đó vào dòng này, không tốn thêm phí AI.`, jobId: same.jobId }
      }
      return { ok: false, message: `Đúng file này đã được nhập ngày ${day(same.createdAt)}${same.status === 'rejected' ? ' và đã bị từ chối' : ''}. Mở bản đó thay vì đọc lại.`, jobId: same.jobId, ask: canApprove ? 'duplicate' : undefined }
    }
    if (!confirmed && !same) {
      // Unreadable text is the reading's problem to report, with its own words.
      const text = await prepareSource(file).then((p) => p.text, () => '')
      const near = text ? await findSimilarJob(supplier.websiteId, text) : null
      if (near) {
        const percent = Math.min(99, Math.round(near.score * 100))
        return {
          ok: false,
          jobId: near.jobId,
          ask: 'similar',
          message: mine.has(near.jobId)
            ? `Nhà cung cấp đã sửa file này (giống ${percent}% bản đã nhập ngày ${day(near.createdAt)}). Đọc bản mới?`
            : `Giống ${percent}% file "${near.fileName}" đã nhập ngày ${day(near.createdAt)}, nhiều khả năng chỉ khác ngày khởi hành. Nên bấm "Thêm ngày vào tour đã có" ở dòng này thay vì tạo tour mới.`,
        }
      }
    }

    const jobId = await createImportJob(actor, newRequestId(), {
      productType: 'group_tour',
      files: [file],
      options: jobOptionsSchema.parse({ source }),
      repeated: Boolean(same),
      note: `Từ bảng nhà cung cấp ${supplier.code}`,
    })
    revalidatePath(`/admin/nha-cung-cap/${supplierId}`)
    revalidatePath('/admin/nhap-ai')
    return { ok: true, message: `Đã đưa "${file.name}" vào AI Import. AI đọc khoảng 1 đến 3 phút, xong sẽ chờ duyệt.`, jobId }
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' }
  }
}

/** A draft uploaded by hand gets its row, so the comparison with the table and the link to it work for it too. */
async function adopt(client: SupabaseClient, jobId: string, source: ImportSource): Promise<boolean> {
  const job = await getJob(client, jobId)
  if (!job?.extraction || job.status !== 'ready' || job.options.source) return false
  const options = { ...job.options, source }
  const checks = runChecks(job.reviewedExtraction ?? job.extraction, job.sourceTexts, await existingTourRefs(cmsWebsiteId()), options, { id: jobId, fileNames: job.sourceFiles.map((f) => f.name), pickupCatalogue: await pickupCatalogueRef(cmsWebsiteId()) })
  const { data, error } = await client.from('ai_import_jobs').update({ options, checks }).eq('id', jobId).eq('status', 'ready').select('id')
  return !error && Boolean(data?.length)
}
