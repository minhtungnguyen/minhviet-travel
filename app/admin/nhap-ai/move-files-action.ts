'use server'

import { revalidatePath } from 'next/cache'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import { newRequestId } from '@/shared/http/request-id'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { moveLegacySourceFiles } from '@/lib/ai-import/jobs'

export type MoveFilesResult = { ok: boolean; message: string }

/**
 * Owner 15/12/2026 (câu 14): move the original supplier files of earlier AI
 * Import jobs into the locked bucket. Only the system owner (role.manage =
 * SUPER_ADMIN) runs it; each file is copied, checked, then the old one deleted.
 */
export async function moveAiImportFilesAction(): Promise<MoveFilesResult> {
  const actor = await resolveActor()
  if (!hasPermission(actor, 'role.manage')) return { ok: false, message: 'Chỉ Quản trị hệ thống mới chuyển kho file.' }
  try {
    const report = await moveLegacySourceFiles()
    await recordAuditLog({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      action: 'ai_import.files_moved',
      entityType: 'storage',
      requestId: newRequestId(),
      source: 'admin-ui',
      success: report.failed.length === 0,
      reason: `moved ${report.moved.length}, already done ${report.skipped.length}, failed ${report.failed.length}`,
    })
    revalidatePath('/admin/nhap-ai')
    if (report.failed.length > 0) {
      return {
        ok: false,
        message: `Đã chuyển ${report.moved.length} file. ${report.failed.length} file chưa chuyển (file cũ giữ nguyên): ${report.failed
          .map((f) => `${f.path.split('/').pop()} (${f.reason})`)
          .join('; ')}`,
      }
    }
    return {
      ok: true,
      message:
        report.moved.length === 0
          ? 'Không còn file nào ở kho cũ.'
          : `Đã chuyển ${report.moved.length} file sang kho khóa, kiểm tra khớp từng file rồi mới xóa bản cũ.`,
    }
  } catch (error) {
    const text = error instanceof Error ? error.message : ''
    if (/bucket not found/i.test(text)) return { ok: false, message: 'Kho khóa chưa có: cần chạy SQL 0054 trước.' }
    return { ok: false, message: `Chưa chuyển được: ${text || 'lỗi kho file'}` }
  }
}
