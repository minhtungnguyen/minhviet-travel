import { AppError } from '@/shared/errors/app-error'
import { hasPermission, requirePermission, type ActorContext } from '@/shared/auth/guards'
import type { AuditLogger } from '@/modules/audit/domain/types'
import {
  SUPPLIER_DOC_MAX_BYTES,
  SUPPLIER_DOC_MIME,
  fileExtension,
  isAllowedDocFile,
  isLockedKind,
  supplierDocInputSchema,
  supplierFilePath,
} from '@/lib/suppliers/documents/model'
import type { DocFile, SupplierDocRepository } from '@/lib/suppliers/documents/repository'

export type UploadedFile = { name: string; mime: string; data: Buffer }

/** Storage operations (service role, lib/suppliers/documents/files.ts); injected so the rules are unit-testable. */
export type SupplierFileStore = {
  put(path: string, data: Buffer, mime: string): Promise<void>
  remove(path: string): Promise<void>
  sign(path: string, downloadName: string): Promise<string | null>
  sha256(data: Buffer): string
}

const NOT_READY = 'Hồ sơ nhà cung cấp chưa bật: cần chạy SQL 0054 trên database.'

/**
 * Hồ sơ làm việc của nhà cung cấp (owner 15/12/2026). The code checks the
 * same rules as RLS (policies/0036) so people get a clear message:
 *   - xem hồ sơ chung: supplier.docs.read (or rates.read / docs.manage)
 *   - ngăn khóa (giá TA, chính sách, hợp đồng): supplier.rates.read
 *   - thêm / sửa / lưu trữ: supplier.docs.manage (+ rates.read for the locked kinds)
 * Every opened locked file is written to audit_logs (ai, lúc nào, file nào).
 */
export class SupplierDocService {
  constructor(
    private readonly repository: SupplierDocRepository,
    private readonly files: SupplierFileStore,
    private readonly auditLogger: AuditLogger,
  ) {}

  static canRead(actor: ActorContext) {
    return ['supplier.docs.read', 'supplier.rates.read', 'supplier.docs.manage'].some((key) => hasPermission(actor, key))
  }

  static canReadLocked(actor: ActorContext) {
    return hasPermission(actor, 'supplier.rates.read')
  }

  static canManage(actor: ActorContext) {
    return hasPermission(actor, 'supplier.docs.manage')
  }

  async list(actor: ActorContext, supplierId: string) {
    if (!SupplierDocService.canRead(actor)) throw AppError.forbidden('Bạn chưa có quyền xem hồ sơ nhà cung cấp.')
    const docs = await this.repository.listForSupplier(supplierId)
    if (!docs) return null
    // RLS already hid the locked rows; drop them again in case a policy is ever loosened.
    return docs
      .filter((d) => !isLockedKind(d.kind) || SupplierDocService.canReadLocked(actor))
      .map((doc) => {
        const copy = { ...doc }
        delete copy.filePath
        return copy
      })
  }

  async save(
    actor: ActorContext,
    websiteId: string,
    supplierId: string,
    id: string | null,
    raw: unknown,
    upload: UploadedFile | null,
    requestId: string,
  ) {
    requirePermission(actor, 'supplier.docs.manage')
    const input = supplierDocInputSchema.parse(raw)
    if (isLockedKind(input.kind) && !SupplierDocService.canReadLocked(actor)) {
      throw AppError.forbidden('Giá TA, chính sách bán hàng và hợp đồng cần quyền "Mở ngăn khóa nhà cung cấp".')
    }
    const existing = id ? await this.repository.findById(id) : null
    if (id && !existing) throw AppError.notFound('SupplierDocument', id)
    if (existing && (existing.websiteId !== websiteId || existing.supplierId !== supplierId)) throw AppError.forbidden()
    if (existing && isLockedKind(existing.kind) && !SupplierDocService.canReadLocked(actor)) throw AppError.forbidden()
    if (existing?.file && !upload && isLockedKind(existing.kind) !== isLockedKind(input.kind)) {
      throw AppError.validation('Tài liệu có file không chuyển được giữa ngăn khóa và hồ sơ chung. Hãy tạo tài liệu mới.')
    }

    const hasFile = Boolean(upload) || Boolean(existing?.file)
    if (!input.content && input.links.length === 0 && !hasFile) {
      throw AppError.validation('Tài liệu cần ít nhất một trong ba: nội dung, link, hoặc file.')
    }

    let stored: DocFile | null = null
    if (upload) {
      if (!isAllowedDocFile(upload.name)) throw AppError.validation('Chỉ nhận PDF, Excel, Word, CSV hoặc ảnh JPG/PNG/WEBP.')
      if (upload.data.length === 0) throw AppError.validation('File rỗng.')
      if (upload.data.length > SUPPLIER_DOC_MAX_BYTES) throw AppError.validation('File quá 25 MB.')
      const mime = SUPPLIER_DOC_MIME[fileExtension(upload.name)]
      stored = { path: supplierFilePath(supplierId, input.kind, upload.name), name: upload.name.slice(-255), size: upload.data.length, mime, sha256: this.files.sha256(upload.data) }
      await this.files.put(stored.path, upload.data, mime)
    }

    let savedId: string
    try {
      if (existing) {
        await this.repository.update(existing.id, input, stored)
        savedId = existing.id
      } else {
        if ((await this.repository.listForSupplier(supplierId)) === null) throw AppError.validation(NOT_READY)
        savedId = await this.repository.create(websiteId, supplierId, input, stored)
      }
    } catch (error) {
      // The row was refused: do not leave an orphan file in the locked bucket.
      if (stored) await this.files.remove(stored.path).catch(() => undefined)
      throw error
    }
    // A replaced file is kept: the old rate sheet stays reachable only through the audit trail, never deleted silently.
    await this.auditLogger({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      websiteId,
      action: existing ? 'supplier.document.updated' : 'supplier.document.created',
      entityType: 'supplier_document',
      entityId: savedId,
      requestId,
      source: 'admin-ui',
      // Locked file names stay out of audit_logs (ADMIN reads the log but not the drawer).
      reason: `${input.kind}${stored && !isLockedKind(input.kind) ? ` file ${stored.name}` : stored ? ' file' : ''}`,
    })
    return savedId
  }

  async setArchived(actor: ActorContext, websiteId: string, id: string, archived: boolean, requestId: string) {
    requirePermission(actor, 'supplier.docs.manage')
    const doc = await this.repository.findById(id)
    if (!doc || doc.websiteId !== websiteId) throw AppError.notFound('SupplierDocument', id)
    await this.repository.setStatus(id, archived ? 'ARCHIVED' : 'ACTIVE')
    await this.auditLogger({
      actorUserId: actor.userId,
      organizationId: actor.organizationId,
      websiteId,
      action: archived ? 'supplier.document.archived' : 'supplier.document.restored',
      entityType: 'supplier_document',
      entityId: id,
      requestId,
      source: 'admin-ui',
      reason: doc.kind,
    })
  }

  /** A 5-minute link to the file; locked kinds are logged (owner 15/12: ai mở, lúc nào, file nào). */
  async openFile(actor: ActorContext, websiteId: string, supplierId: string, id: string, requestId: string) {
    if (!SupplierDocService.canRead(actor)) throw AppError.forbidden('Bạn chưa có quyền xem hồ sơ nhà cung cấp.')
    const doc = await this.repository.findById(id) // RLS: a locked row is invisible without rates.read
    if (!doc || doc.websiteId !== websiteId || doc.supplierId !== supplierId || !doc.filePath || !doc.file) {
      throw AppError.notFound('SupplierDocument', id)
    }
    const locked = isLockedKind(doc.kind)
    if (locked && !SupplierDocService.canReadLocked(actor)) throw AppError.forbidden()
    const url = await this.files.sign(doc.filePath, doc.file.name)
    if (!url) throw AppError.validation('Không tạo được link mở file. Thử lại sau ít phút.')
    if (locked) {
      await this.auditLogger({
        actorUserId: actor.userId,
        organizationId: actor.organizationId,
        websiteId,
        action: 'supplier.document.file_opened',
        entityType: 'supplier_document',
        entityId: id,
        requestId,
        source: 'admin-ui',
        reason: doc.kind, // entityId = the document; never the file name (ADMIN reads audit_logs)
      })
    }
    return url
  }
}
