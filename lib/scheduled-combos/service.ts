import { AppError } from '@/shared/errors/app-error'
import { hasPermission, requirePermission, requireWebsiteAccess, type ActorContext } from '@/shared/auth/guards'
import { resolveWebsiteOrganizationId } from '@/shared/organization/resolve-website-organization'
import type { SupabaseClientLike } from '@/shared/supabase/types'
import type { AuditLogger } from '@/modules/audit/domain/types'
import { readWorkbook } from '@/lib/ai-import/xlsx'
import { todayInVietnam } from '@/lib/group-tours/derive'
import type { ComboAdminRepository } from '@/lib/scheduled-combos/admin-repository'
import { diffSchedule } from '@/lib/scheduled-combos/diff'
import { PRICE_SYNCS, sheetIdFrom, type PriceSync } from '@/lib/scheduled-combos/sheet-sync'
import type { SheetSyncStore } from '@/lib/scheduled-combos/sheet-sync-store'
import { parseSchedule } from '@/lib/scheduled-combos/sheet-parser'
import { comboInputSchema, departureRowSchema, type StaffCombo } from '@/lib/scheduled-combos/schema'

export const COMBO_FILE_MAX_BYTES = 10 * 1024 * 1024
const PUBLISH_DENIED = 'Combo đang hiển thị trên web: cần quyền "Đăng combo, duyệt giá" (combo.publish). Hãy nhờ quản lý duyệt.'

/**
 * Rules for the admin. The database checks the same rights again (RLS of
 * policies/0038), so skipping this layer still changes nothing on the website.
 */
export class ScheduledComboService {
  constructor(
    private readonly repo: ComboAdminRepository,
    private readonly client: SupabaseClientLike,
    private readonly audit: AuditLogger,
    private readonly sheets: SheetSyncStore,
  ) {}

  private async access(actor: ActorContext, websiteId: string) {
    requireWebsiteAccess(actor, { id: websiteId, organizationId: await resolveWebsiteOrganizationId(this.client, websiteId) })
  }
  private async log(actor: ActorContext, combo: { id: string; websiteId: string }, action: string, requestId: string, reason?: string) {
    await this.audit({ actorUserId: actor.userId, organizationId: actor.organizationId, websiteId: combo.websiteId, action, entityType: 'combo', entityId: combo.id, requestId, source: 'admin-ui', reason })
  }

  async list(actor: ActorContext, websiteId: string) {
    requirePermission(actor, 'combo.read')
    return this.repo.list(websiteId, todayInVietnam())
  }
  async get(actor: ActorContext, id: string) {
    requirePermission(actor, 'combo.read')
    const combo = await this.repo.find(id, todayInVietnam())
    if (!combo) throw AppError.notFound('Combo', id)
    return combo
  }
  /** Loads a combo this person may change dates and prices of. */
  private async editable(actor: ActorContext, id: string) {
    requirePermission(actor, 'combo.manage')
    const combo = await this.get(actor, id)
    await this.access(actor, combo.websiteId)
    if (combo.status === 'PUBLISHED' && !hasPermission(actor, 'combo.publish')) throw AppError.forbidden(PUBLISH_DENIED)
    return combo
  }

  async save(actor: ActorContext, websiteId: string, id: string | null, raw: unknown, requestId: string) {
    requirePermission(actor, 'combo.manage')
    const input = comboInputSchema.parse(raw)
    const existing = id ? await this.editable(actor, id) : null
    if (!existing) await this.access(actor, websiteId)
    if (input.status === 'PUBLISHED' && !hasPermission(actor, 'combo.publish')) throw AppError.forbidden(PUBLISH_DENIED)
    // Someone without supplier rights does not see the supplier: keep it, never clear it.
    if (!hasPermission(actor, 'supplier.read') && !hasPermission(actor, 'supplier.manage')) input.supplierId = existing?.supplierId
    const savedId = id ?? (await this.repo.create(websiteId, input, actor.userId))
    if (id) await this.repo.update(id, input, actor.userId)
    await this.log(actor, { id: savedId, websiteId: existing?.websiteId ?? websiteId }, id ? 'combo.updated' : 'combo.created', requestId)
    return savedId
  }

  async remove(actor: ActorContext, id: string, requestId: string) {
    const combo = await this.editable(actor, id)
    await this.repo.softDelete(id, actor.userId)
    await this.log(actor, combo, 'combo.deleted', requestId)
  }

  async saveDeparture(actor: ActorContext, comboId: string, departureId: string | null, raw: unknown, isOpen: boolean, requestId: string) {
    const combo = await this.editable(actor, comboId)
    const row = departureRowSchema.parse(raw)
    const known = (list: { key: string }[], key: string) => list.some((x) => x.key === key)
    for (const [cls, bands] of Object.entries(row.prices)) {
      if (!known(combo.priceClasses, cls) || Object.keys(bands).some((b) => !known(combo.ageBands, b))) throw AppError.validation('Giá thuộc hạng hoặc nhóm tuổi không có trong combo')
    }
    await this.repo.saveDeparture(comboId, departureId, row, isOpen)
    await this.log(actor, combo, 'combo.departure_saved', requestId, `${row.departureDate} ${row.outboundCode}/${row.returnCode}${isOpen ? '' : ' (tạm ẩn)'}`)
  }

  /** Reads the file and stores the comparison. Nothing on the website changes here. */
  async uploadFile(actor: ActorContext, comboId: string, file: { name: string; data: Buffer }, requestId: string): Promise<string> {
    requirePermission(actor, 'combo.manage')
    const combo = await this.get(actor, comboId)
    await this.access(actor, combo.websiteId)
    if (file.data.length > COMBO_FILE_MAX_BYTES) throw AppError.validation('File lớn hơn 10 MB.')
    let sheets
    try {
      sheets = await readWorkbook(file.data)
    } catch (error) {
      throw AppError.validation(error instanceof Error ? error.message : 'Không đọc được file.')
    }
    const today = todayInVietnam()
    const parsed = parseSchedule(sheets, { priceClasses: combo.priceClasses, ageBands: combo.ageBands, sourceMatch: combo.sourceMatch, needsFlight: combo.components.includes('FLIGHT'), today })
    if (parsed.sheets.length === 0) {
      throw AppError.validation(`Không tìm thấy tab của combo này trong file.${combo.sourceMatch ? ` Đang tìm tab có chữ "${combo.sourceMatch}" và cột "Thời gian", "Giá combo".` : ''}`)
    }
    const { changes, summary } = diffSchedule(parsed, combo.departures, today)
    const id = await this.repo.createImport(comboId, file.name.slice(0, 300), changes, summary, actor.userId)
    await this.log(actor, combo, 'combo.file_compared', requestId, `${file.name}: ${changes.length} thay đổi`)
    return id
  }

  /** null = migration 0058 is not on this database yet. */
  async sheetSettings(actor: ActorContext, comboId: string) {
    requirePermission(actor, 'combo.read')
    return this.sheets.settings(comboId)
  }
  /** A sheet that is switched on puts prices on the website by itself: same right as approving prices. */
  async saveSheetSettings(actor: ActorContext, comboId: string, raw: { link: string; sheetSync: boolean; priceSync: string }, requestId: string) {
    requirePermission(actor, 'combo.publish')
    const combo = await this.editable(actor, comboId)
    const link = raw.link.trim()
    const sheetId = link ? sheetIdFrom(link) : undefined
    if (sheetId === null) throw AppError.validation('Link chưa đúng. Dán link dạng https://docs.google.com/spreadsheets/d/…')
    if (raw.sheetSync && !sheetId) throw AppError.validation('Dán link Google Sheet trước khi bật tự đọc.')
    const priceSync = PRICE_SYNCS.find((p): p is PriceSync => p === raw.priceSync)
    if (!priceSync) throw AppError.validation('Chọn cách đưa giá lên web.')
    await this.sheets.saveSettings(comboId, { sheetId, sheetSync: raw.sheetSync, priceSync })
    await this.log(actor, combo, 'combo.sheet_settings_saved', requestId, `${raw.sheetSync ? 'bật' : 'tắt'} tự đọc, giá: ${priceSync}`)
  }
  /** Checks the right to run the sync now; the sync itself runs with the server's client. */
  async canReadSheetNow(actor: ActorContext, comboId: string) {
    return this.editable(actor, comboId)
  }

  async imports(actor: ActorContext, comboId: string) {
    requirePermission(actor, 'combo.read')
    return this.repo.imports(comboId)
  }
  async getImport(actor: ActorContext, comboId: string, importId: string) {
    requirePermission(actor, 'combo.read')
    const found = await this.repo.findImport(importId)
    if (!found || found.comboId !== comboId) throw AppError.notFound('ComboImport', importId)
    return found
  }

  async approve(actor: ActorContext, comboId: string, importId: string, keys: string[], requestId: string) {
    const combo = await this.editable(actor, comboId)
    const found = await this.getImport(actor, comboId, importId)
    const known = new Set(found.changes.map((c) => c.key))
    const ticked = [...new Set(keys)].filter((k) => known.has(k))
    if (ticked.length === 0 && found.changes.length > 0) throw AppError.validation('Chưa tick thay đổi nào. Nếu không dùng file này, bấm "Bỏ file này".')
    const applied = await this.repo.applyImport(importId, ticked)
    await this.log(actor, combo, 'combo.prices_approved', requestId, `${found.sourceName}: duyệt ${applied}/${found.changes.length} thay đổi`)
    return applied
  }
  async discard(actor: ActorContext, comboId: string, importId: string, requestId: string) {
    const combo = await this.editable(actor, comboId)
    await this.getImport(actor, comboId, importId)
    await this.repo.discardImport(importId)
    await this.log(actor, combo, 'combo.file_discarded', requestId)
  }
}
export type AdminCombo = StaffCombo & { websiteId: string }
