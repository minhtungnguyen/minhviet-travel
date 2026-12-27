'use server'

import { revalidatePath } from 'next/cache'
import { ZodError } from 'zod'
import { hasPermission, resolveActor } from '@/shared/auth/session'
import type { ActorContext } from '@/shared/auth/guards'
import { todayInVietnam } from '@/lib/group-tours/derive'
import { newRequestId } from '@/shared/http/request-id'
import { getServerSupabaseClient } from '@/shared/supabase/server-client'
import { recordAuditLog } from '@/modules/audit/application/audit.service'
import { connectBot } from '@/lib/ai-marketing/telegram/webhook'
import { makeStartCode } from '@/lib/ai-marketing/telegram/card'
import { sheetIdFrom } from '@/lib/scheduled-combos/sheet-sync'
import { SHAREPOINT_LINK } from '@/lib/google-sheets/download'
import { priceSheetInputSchema } from '@/lib/supplier-sheets/model'
import { doubtfulLink, linkedProgram } from '@/lib/supplier-sheets/seats'
import { readSheetNow, refreshTourSeats } from '@/lib/supplier-sheets/run'
import { PriceSheetStore } from '@/lib/supplier-sheets/store'
import { GROUP_CODE, GROUP_PERMISSION } from '@/lib/supplier-sheets/telegram-group'
import { SupplierRepository } from '@/lib/suppliers/repository'

export type SheetActionResult = { ok: true; message: string; url?: string } | { ok: false; message: string }

async function run(work: (actor: ActorContext) => Promise<{ message: string; url?: string }>): Promise<SheetActionResult> {
  try {
    const actor = await resolveActor()
    if (!hasPermission(actor, GROUP_PERMISSION)) return { ok: false, message: 'Cần quyền sửa giá vốn để làm việc này.' }
    const result = await work(actor)
    revalidatePath('/admin/nha-cung-cap', 'layout')
    return { ok: true, ...result }
  } catch (error) {
    if (error instanceof ZodError) return { ok: false, message: error.issues[0]?.message ?? 'Dữ liệu chưa hợp lệ' }
    return { ok: false, message: error instanceof Error ? error.message : 'Có lỗi xảy ra.' }
  }
}

async function readAndTell(websiteId: string, id: string, saved: string) {
  const o = await readSheetNow(websiteId, id)
  if (!o.ok) return `${saved}Chưa đọc được bảng: ${o.error}`
  return `${saved}Đã đọc bảng${o.changes ? `, ${o.changes} chương trình thay đổi so với lần trước${o.linked ? ', đã báo Telegram' : ' (chưa nối nhóm Telegram nên chưa báo)'}` : ''}.`
}

/** The supplier is looked up again here: the website id is never taken from the browser. */
async function supplierOf(supplierId: string) {
  const client = await getServerSupabaseClient()
  const supplier = await new SupplierRepository(client).findById(supplierId)
  if (!supplier) throw new Error('Không tìm thấy nhà cung cấp.')
  return { store: new PriceSheetStore(client), supplier }
}

export async function savePriceSheetAction(supplierId: string, id: string | null, raw: unknown): Promise<SheetActionResult> {
  return run(async (actor) => {
    const input = priceSheetInputSchema.parse(raw)
    const plain = input.link.split(/[?#]/)[0]
    const sheetId = SHAREPOINT_LINK.test(plain) ? plain : sheetIdFrom(input.link)
    if (!sheetId) throw new Error('Chưa nhận ra link. Dùng link Google Sheet (https://docs.google.com/spreadsheets/d/...) hoặc link Excel trên SharePoint (https://....sharepoint.com/:x:/...).')
    const { store, supplier } = await supplierOf(supplierId)
    if (!supplier.serviceTypes.includes(input.categoryKey)) throw new Error('Nhà cung cấp này chưa thuộc mảng đó. Chọn nhóm cho nhà cung cấp trước.')
    const savedId = await store.save(supplier.websiteId, supplierId, id, { ...input, sheetId })
    await recordAuditLog({ actorUserId: actor.userId, organizationId: actor.organizationId, websiteId: supplier.websiteId, action: id ? 'supplier.price_sheet.updated' : 'supplier.price_sheet.created', entityType: 'supplier', entityId: supplierId, requestId: newRequestId(), source: 'admin-ui', reason: `${supplier.code} ${input.categoryKey}` })
    return { message: input.enabled ? await readAndTell(supplier.websiteId, savedId, 'Đã lưu. ') : 'Đã lưu, đang tạm dừng theo dõi.' }
  })
}

export async function readPriceSheetAction(supplierId: string, id: string): Promise<SheetActionResult> {
  return run(async () => {
    const { store, supplier } = await supplierOf(supplierId)
    if (!(await store.list({ supplierId }))?.some((s) => s.id === id)) throw new Error('Không tìm thấy bảng này.')
    return { message: await readAndTell(supplier.websiteId, id, '') }
  })
}

/** `program` = null ends the link; the tour then shows "Nhận khách" again. */
export async function linkTourProgramAction(supplierId: string, tourId: string, target: { priceSheetId: string; programKey: string; programTab?: string } | null): Promise<SheetActionResult> {
  return run(async (actor) => {
    const { store, supplier } = await supplierOf(supplierId)
    const tour = (await store.supplierTours(supplierId, todayInVietnam())).find((t) => t.id === tourId)
    if (!tour) throw new Error('Tour này không thuộc nhà cung cấp.')
    const program = target && linkedProgram(target, (await store.list({ supplierId }))?.find((s) => s.id === target.priceSheetId)?.programs ?? [])
    if (target && !program) throw new Error('Không còn thấy chương trình này trong bảng. Tải lại trang rồi chọn lại.')
    await store.linkTour(tourId, target && program ? { priceSheetId: target.priceSheetId, programKey: program.key, programTab: program.tab, programName: program.name } : null)
    const rows = await refreshTourSeats(supplier.websiteId, tourId)
    await recordAuditLog({ actorUserId: actor.userId, organizationId: actor.organizationId, websiteId: supplier.websiteId, action: target ? 'group_tour.seats.linked' : 'group_tour.seats.unlinked', entityType: 'group_tour', entityId: tourId, requestId: newRequestId(), source: 'admin-ui', reason: program?.name.slice(0, 200) })
    revalidatePath('/admin/tour-ghep', 'layout')
    if (!target) return { message: 'Đã bỏ nối. Tour trở lại cách ghi như trước.' }
    const doubt = program && doubtfulLink(tour, program, todayInVietnam())
    if (doubt) return { message: `Đã nối, nhưng cần xem lại. ${doubt}` }
    return { message: rows.length ? `Đã nối. Có tình trạng chỗ của ${rows.length} ngày, web cập nhật ngay.` : 'Đã nối. Bảng này chưa ghi số chỗ cho chương trình, web vẫn ghi "Nhận khách".' }
  })
}

/** Opens Telegram's own "add the bot to a group" screen; the group is saved when Telegram sends the code back. */
export async function linkSupplierGroupAction(): Promise<SheetActionResult> {
  return run(async (actor) => {
    const { token, username } = await connectBot()
    await recordAuditLog({ actorUserId: actor.userId, organizationId: actor.organizationId, action: 'supplier.telegram_group.link_requested', entityType: 'user_profile', entityId: actor.userId, requestId: newRequestId(), source: 'admin-ui' })
    return { url: `https://t.me/${username}?startgroup=${makeStartCode(token, actor.userId, Date.now(), GROUP_CODE)}`, message: 'Bấm nút bên dưới, chọn nhóm "Nhắc lịch nhà cung cấp" rồi xác nhận thêm bot. Liên kết có hiệu lực 15 phút.' }
  })
}
